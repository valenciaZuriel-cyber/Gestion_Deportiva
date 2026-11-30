import { useState, useEffect, useCallback } from 'react';
import { Plus, Pencil, Search, CheckCircle, UserCheck, UserX } from 'lucide-react';
import Sidebar from '../components/Sidebar';
import fetchClient from '../api/fetchClient';

function obtenerEnteroPositivo(valor) {
  const num = Number(valor);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function normalizarItem(raw, idx) {
  const disponible = Number(
    raw?.cantidadDisponible ?? raw?.disponibles ?? raw?.stockDisponible ?? raw?.cantidad ?? 0
  );
  const total = Number(
    raw?.cantidadTotal ?? raw?.total ?? raw?.stockTotal ?? Math.max(disponible, 0)
  );
  const idValido = obtenerEnteroPositivo(raw?.id ?? raw?.itemId);

  return {
    id: idValido ?? raw?.id ?? raw?.itemId ?? idx + 1,
    codigo: raw?.codigo ?? raw?.sku ?? `MAT-${idx + 1}`,
    nombre: raw?.nombre ?? raw?.name ?? 'Artículo deportivo',
    deporte: raw?.deporte ?? raw?.disciplina ?? 'Otros',
    estadoFisico: String(raw?.estadoFisico ?? raw?.estado_fisico ?? 'BUENO').toUpperCase(),
    cantidadDisponible: disponible,
    cantidadTotal: total,
  };
}

function obtenerNombreSolicitante(loan) {
  if (typeof loan?.usuario === 'string' && loan.usuario.trim()) {
    return loan.usuario.trim();
  }
  return (
    loan?.usuario?.nombre ||
    loan?.usuario?.name ||
    loan?.user?.nombre ||
    loan?.user?.name ||
    loan?.solicitante ||
    loan?.nombreUsuario ||
    loan?.usuarioNombre ||
    'Sin nombre'
  );
}

function obtenerMatriculaSolicitante(loan) {
  return (
    loan?.matricula ||
    loan?.usuario?.matricula ||
    loan?.user?.matricula ||
    '-'
  );
}

function obtenerNombreArticuloPrestado(loan) {
  if (typeof loan?.item === 'string' && loan.item.trim()) {
    return loan.item.trim();
  }
  return (
    loan?.item?.nombre ||
    loan?.item?.name ||
    loan?.itemNombre ||
    loan?.articulo ||
    'Artículo'
  );
}

function estaUsuarioActivo(user) {
  if (typeof user?.activo === 'boolean') return user.activo;
  if (typeof user?.active === 'boolean') return user.active;
  const estadoStr = String(user?.estatus ?? user?.estado ?? '').toUpperCase();
  if (estadoStr === 'INACTIVO' || estadoStr === 'DESACTIVADO' || estadoStr === 'FALSE') {
    return false;
  }
  return true;
}

export default function AdminPanel() {
  const [activeTab, setActiveTab] = useState('items'); // 'items' | 'loans' | 'users'
  const [items, setItems] = useState([]);
  const [loans, setLoans] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', text: '' });

  const [itemModal, setItemModal] = useState(null);
  const [returnForm, setReturnForm] = useState({});
  const [searchUser, setSearchUser] = useState('');

  const cargarTodo = useCallback(async ({ silencioso = false } = {}) => {
    if (!silencioso) {
      setLoading(true);
      setFeedback({ type: '', text: '' });
    }
    try {
      const [resItems, resLoans, resUsers] = await Promise.all([
        fetchClient.get('/api/sports/items'),
        fetchClient.get('/api/sports/loans'),
        fetchClient.get('/api/users'),
      ]);

      const listaItems = Array.isArray(resItems)
        ? resItems
        : resItems?.items || resItems?.data || [];
      const listaLoans = Array.isArray(resLoans)
        ? resLoans
        : resLoans?.loans || resLoans?.data || [];
      const listaUsers = Array.isArray(resUsers)
        ? resUsers
        : resUsers?.users || resUsers?.data || [];

      setItems(listaItems.map(normalizarItem));
      setLoans(
        listaLoans.filter((l) => String(l?.estatus ?? l?.estado ?? '').toUpperCase() === 'ACTIVO')
      );
      setUsers(listaUsers);
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'Error al cargar datos del panel.' });
    } finally {
      if (!silencioso) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  // 1. Alta y edición de ítems
  const handleSaveItem = async (e) => {
    e.preventDefault();
    const { mode, data } = itemModal;
    setFeedback({ type: '', text: '' });

    try {
      if (mode === 'create') {
        await fetchClient.post('/api/sports/items', {
          codigo: data.codigo.trim(),
          nombre: data.nombre.trim(),
          deporte: data.deporte,
          estadoFisico: data.estadoFisico,
          cantidadTotal: Number(data.cantidadTotal),
        });
      } else {
        const itemId = obtenerEnteroPositivo(data.id);
        if (!itemId) {
          throw new Error('El ID del artículo debe ser un número entero positivo.');
        }
        await fetchClient.patch(`/api/sports/items/${itemId}`, {
          nombre: data.nombre.trim(),
          deporte: data.deporte,
          estadoFisico: data.estadoFisico,
          cantidadTotal: Number(data.cantidadTotal),
        });
      }
      setItemModal(null);
      await cargarTodo({ silencioso: true });
      setFeedback({
        type: 'ok',
        text: mode === 'create' ? 'Ítem creado correctamente.' : 'Ítem actualizado correctamente.',
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No se pudo guardar el ítem.' });
    }
  };

  // 2. Liberación de material ahí mismo en Recepción de Material + mensaje en pantalla
  const handleReceiveMaterial = async (loan) => {
    const loanId = obtenerEnteroPositivo(loan?.loanId ?? loan?.id);
    if (!loanId) {
      setFeedback({
        type: 'error',
        text: 'El préstamo no tiene un loanId entero positivo válido.',
      });
      return;
    }

    const current = returnForm[loanId] || { estadoDevolucion: 'BUENO', notas: '' };
    const nombreArticulo = obtenerNombreArticuloPrestado(loan);
    setSubmittingId(loanId);
    setFeedback({ type: '', text: '' });

    try {
      await fetchClient.patch(`/api/sports/loans/${loanId}/return`, {
        estadoDevolucion: current.estadoDevolucion,
        notas: current.notas.trim(),
      });

      setLoans((prev) =>
        prev.filter((l) => obtenerEnteroPositivo(l?.loanId ?? l?.id) !== loanId)
      );
      setActiveTab('loans');
      await cargarTodo({ silencioso: true });
      setFeedback({
        type: 'ok',
        text: `Se liberó el material ${nombreArticulo} correctamente.`,
      });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No se pudo liberar el material.' });
    } finally {
      setSubmittingId(null);
    }
  };

  // 3a. Activar o desactivar usuario con mensaje de confirmación
  const handleToggleUserStatus = async (user) => {
    const uid = obtenerEnteroPositivo(user?.id ?? user?._id);
    if (!uid) {
      setFeedback({ type: 'error', text: 'El ID de usuario debe ser un número entero positivo.' });
      return;
    }

    const activoActual = estaUsuarioActivo(user);
    const nuevoEstado = !activoActual;

    setFeedback({ type: '', text: '' });
    try {
      await fetchClient.patch(`/api/users/${uid}/status`, {
        activo: nuevoEstado,
        estatus: nuevoEstado ? 'ACTIVO' : 'INACTIVO',
      });

      setUsers((prev) =>
        prev.map((u) =>
          (u?.id ?? u?._id) === (user?.id ?? user?._id)
            ? { ...u, activo: nuevoEstado, estatus: nuevoEstado ? 'ACTIVO' : 'INACTIVO' }
            : u
        )
      );

      const nombreUsr = user?.nombre || user?.name || user?.email || '';
      setFeedback({
        type: 'ok',
        text: nuevoEstado
          ? `Se activó el usuario ${nombreUsr}.`.trim()
          : `Se desactivó el usuario ${nombreUsr}.`.trim(),
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.message || 'No se pudo cambiar el estado del usuario.',
      });
    }
  };

  // 3b. Gestión de roles de usuario (USER / ADMIN)
  const handleRoleChange = async (userIdRaw, newRole) => {
    const userId = obtenerEnteroPositivo(userIdRaw);
    if (!userId) {
      setFeedback({ type: 'error', text: 'El ID de usuario debe ser un número entero positivo.' });
      return;
    }

    const rolNormalizado = String(newRole).toUpperCase();
    setFeedback({ type: '', text: '' });
    try {
      await fetchClient.patch(`/api/users/${userId}/role`, { rol: rolNormalizado });
      await cargarTodo({ silencioso: true });
      setFeedback({ type: 'ok', text: `Rol actualizado a ${rolNormalizado}.` });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message || 'No se pudo actualizar el rol.' });
    }
  };

  const filteredUsers = users.filter((u) => {
    const q = searchUser.toLowerCase();
    return (
      String(u?.nombre ?? u?.name ?? '').toLowerCase().includes(q) ||
      String(u?.matricula ?? '').toLowerCase().includes(q) ||
      String(u?.email ?? '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        <h1>Panel de Coordinación Deportiva</h1>

        {feedback.text && (
          <div
            role="status"
            className={feedback.type === 'error' ? 'error-text' : ''}
            style={{
              marginTop: 12,
              marginBottom: 12,
              padding: '10px 14px',
              borderRadius: 8,
              backgroundColor: feedback.type === 'error' ? '#fdecec' : '#eaf7ea',
              color: feedback.type === 'error' ? '#b83b3b' : '#236623',
              fontWeight: 600,
            }}
          >
            {feedback.text}
          </div>
        )}

        <div className="tabs-header">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'items' ? 'active' : ''}`}
            onClick={() => setActiveTab('items')}
          >
            1. Alta y Edición de Ítems
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'loans' ? 'active' : ''}`}
            onClick={() => setActiveTab('loans')}
          >
            2. Recepción de Material ({loans.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            3. Gestión de Usuarios
          </button>
        </div>

        {loading ? (
          <p>Cargando información...</p>
        ) : (
          <>
            {/* SECCIÓN 1: ALTA Y EDICIÓN DE ÍTEMS */}
            {activeTab === 'items' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 16 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      setItemModal({
                        mode: 'create',
                        data: {
                          codigo: '',
                          nombre: '',
                          deporte: 'Fútbol',
                          estadoFisico: 'NUEVO',
                          cantidadTotal: 1,
                        },
                      })
                    }
                  >
                    <Plus size={16} /> Nuevo Ítem
                  </button>
                </div>

                <div className="table-card">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Código</th>
                        <th>Artículo</th>
                        <th>Deporte</th>
                        <th>Estado Físico</th>
                        <th>Disponibles / Total</th>
                        <th>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((item) => (
                        <tr key={item.id}>
                          <td>
                            <span className="item-code">{item.codigo}</span>
                          </td>
                          <td>
                            <strong>{item.nombre}</strong>
                          </td>
                          <td>{item.deporte}</td>
                          <td>
                            <span className={`badge badge-${item.estadoFisico.toLowerCase()}`}>
                              {item.estadoFisico}
                            </span>
                          </td>
                          <td>
                            {item.cantidadDisponible} / {item.cantidadTotal}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              onClick={() => setItemModal({ mode: 'edit', data: { ...item } })}
                            >
                              <Pencil size={15} /> Editar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* SECCIÓN 2: RECEPCIÓN / LIBERACIÓN DE MATERIAL */}
            {activeTab === 'loans' && (
              <div className="table-card">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Estudiante</th>
                      <th>Material (Cant.)</th>
                      <th>Cancha / Actividad</th>
                      <th>Estado Devolución</th>
                      <th>Notas</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {loans.map((loan, idx) => {
                      const loanIdNum = obtenerEnteroPositivo(loan?.loanId ?? loan?.id);
                      const rowKey = loanIdNum ?? `fila-${idx}`;
                      const formKey = loanIdNum ?? rowKey;
                      const current = returnForm[formKey] || { estadoDevolucion: 'BUENO', notas: '' };

                      return (
                        <tr key={rowKey}>
                          <td>
                            <strong>{obtenerNombreSolicitante(loan)}</strong>
                            <br />
                            <small style={{ color: '#8C8C8C' }}>
                              {obtenerMatriculaSolicitante(loan)}
                            </small>
                          </td>
                          <td>
                            {obtenerNombreArticuloPrestado(loan)}
                            {loan?.codigo ? ` (${loan.codigo})` : ''}{' '}
                            <strong>(x{loan?.cantidad ?? 1})</strong>
                          </td>
                          <td>{loan?.canchaOActividad || loan?.cancha_o_actividad || '-'}</td>
                          <td>
                            <select
                              className="input-control"
                              value={current.estadoDevolucion}
                              onChange={(e) =>
                                setReturnForm({
                                  ...returnForm,
                                  [formKey]: { ...current, estadoDevolucion: e.target.value },
                                })
                              }
                            >
                              <option value="BUENO">BUENO</option>
                              <option value="DAÑADO">DAÑADO</option>
                            </select>
                          </td>
                          <td>
                            <input
                              type="text"
                              className="input-control"
                              placeholder="Observaciones..."
                              value={current.notas}
                              onChange={(e) =>
                                setReturnForm({
                                  ...returnForm,
                                  [formKey]: { ...current, notas: e.target.value },
                                })
                              }
                            />
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-success"
                              disabled={!loanIdNum || submittingId === loanIdNum}
                              onClick={() => handleReceiveMaterial(loan)}
                            >
                              <CheckCircle size={15} />{' '}
                              {submittingId === loanIdNum ? 'Liberando...' : 'Recibir Material'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {loans.length === 0 && (
                      <tr>
                        <td colSpan="6" style={{ textAlign: 'center', color: '#8C8C8C', padding: 24 }}>
                          No hay préstamos activos pendientes de recepción.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {/* SECCIÓN 3: GESTIÓN DE USUARIOS */}
            {activeTab === 'users' && (
              <div>
                <div className="input-group" style={{ maxWidth: 340 }}>
                  <div style={{ position: 'relative' }}>
                    <input
                      type="text"
                      className="input-control"
                      style={{ width: '100%', paddingLeft: 36 }}
                      placeholder="Buscar por nombre o matrícula..."
                      value={searchUser}
                      onChange={(e) => setSearchUser(e.target.value)}
                    />
                    <Search
                      size={16}
                      style={{ position: 'absolute', left: 12, top: 12, color: '#8C8C8C' }}
                    />
                  </div>
                </div>

                <div className="table-card">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Nombre</th>
                        <th>Matrícula</th>
                        <th>Correo</th>
                        <th>Estatus</th>
                        <th>Rol (USER / ADMIN)</th>
                        <th>Activar / Desactivar</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((u, idx) => {
                        const uid = u?.id ?? u?._id ?? idx;
                        const rolActual = String(u?.role ?? u?.rol ?? 'USER').toUpperCase();
                        const activo = estaUsuarioActivo(u);

                        return (
                          <tr key={uid}>
                            <td>
                              <strong>{u?.nombre ?? u?.name}</strong>
                            </td>
                            <td>
                              <span className="item-code">{u?.matricula || '-'}</span>
                            </td>
                            <td>{u?.email}</td>
                            <td>
                              <span
                                className={`badge ${
                                  activo ? 'badge-activo-user' : 'badge-desgastado'
                                }`}
                              >
                                {activo ? 'Activo' : 'Inactivo'}
                              </span>
                            </td>
                            <td>
                              <select
                                className="input-control"
                                value={rolActual}
                                onChange={(e) => handleRoleChange(uid, e.target.value)}
                                style={{
                                  backgroundColor: rolActual === 'ADMIN' ? '#D07B7B' : '#7BB2D0',
                                  color: rolActual === 'ADMIN' ? '#FFFFFF' : '#3C3737',
                                  fontWeight: 700,
                                }}
                              >
                                <option value="USER">USER</option>
                                <option value="ADMIN">ADMIN</option>
                              </select>
                            </td>
                            <td>
                              <button
                                type="button"
                                className={`btn ${activo ? 'btn-ghost' : 'btn-success'}`}
                                onClick={() => handleToggleUserStatus(u)}
                              >
                                {activo ? (
                                  <>
                                    <UserX size={15} /> Desactivar
                                  </>
                                ) : (
                                  <>
                                    <UserCheck size={15} /> Activar
                                  </>
                                )}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {/* MODAL ALTA / EDICIÓN DE ÍTEMS */}
        {itemModal && (
          <div className="modal-backdrop">
            <form className="modal-box" onSubmit={handleSaveItem}>
              <h3 style={{ marginBottom: 16 }}>
                {itemModal.mode === 'create'
                  ? 'Nuevo Material Deportivo'
                  : 'Editar Material Deportivo'}
              </h3>

              <div className="input-group">
                <label>Código</label>
                <input
                  required
                  disabled={itemModal.mode === 'edit'}
                  className="input-control"
                  value={itemModal.data.codigo}
                  onChange={(e) =>
                    setItemModal({ ...itemModal, data: { ...itemModal.data, codigo: e.target.value } })
                  }
                />
              </div>

              <div className="input-group">
                <label>Nombre del Artículo</label>
                <input
                  required
                  className="input-control"
                  value={itemModal.data.nombre}
                  onChange={(e) =>
                    setItemModal({ ...itemModal, data: { ...itemModal.data, nombre: e.target.value } })
                  }
                />
              </div>

              <div className="input-group">
                <label>Deporte</label>
                <select
                  className="input-control"
                  value={itemModal.data.deporte}
                  onChange={(e) =>
                    setItemModal({ ...itemModal, data: { ...itemModal.data, deporte: e.target.value } })
                  }
                >
                  <option value="Fútbol">Fútbol</option>
                  <option value="Básquetbol">Básquetbol</option>
                  <option value="Voleibol">Voleibol</option>
                  <option value="Otros">Otros</option>
                </select>
              </div>

              <div className="input-group">
                <label>Estado Físico</label>
                <select
                  className="input-control"
                  value={itemModal.data.estadoFisico}
                  onChange={(e) =>
                    setItemModal({
                      ...itemModal,
                      data: { ...itemModal.data, estadoFisico: e.target.value },
                    })
                  }
                >
                  <option value="NUEVO">NUEVO</option>
                  <option value="BUENO">BUENO</option>
                  <option value="DESGASTADO">DESGASTADO</option>
                </select>
              </div>

              <div className="input-group">
                <label>Cantidad Total</label>
                <input
                  type="number"
                  min="1"
                  required
                  className="input-control"
                  value={itemModal.data.cantidadTotal}
                  onChange={(e) =>
                    setItemModal({
                      ...itemModal,
                      data: { ...itemModal.data, cantidadTotal: e.target.value },
                    })
                  }
                />
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ flex: 1 }}
                  onClick={() => setItemModal(null)}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" style={{ flex: 2 }}>
                  {itemModal.mode === 'create' ? 'Guardar Ítem' : 'Actualizar Ítem'}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}