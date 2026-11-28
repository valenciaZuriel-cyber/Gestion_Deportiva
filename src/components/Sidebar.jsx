import { NavLink, useNavigate } from 'react-router-dom';
import { Home, HandHelping, ShieldCheck, User, LogOut } from 'lucide-react';

function obtenerSesion() {
  try {
    const raw = localStorage.getItem('sesion_deportes');
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    const role = String(
      parsed?.role || parsed?.rol || parsed?.user?.rol || parsed?.user?.role || 'USER'
    ).toUpperCase();
    const nombre =
      parsed?.nombre ||
      parsed?.name ||
      parsed?.user?.nombre ||
      parsed?.user?.name ||
      parsed?.email ||
      parsed?.user?.email ||
      (role === 'ADMIN' ? 'Coordinación' : 'Estudiante Universitario');
    return { ...parsed, role, nombre };
  } catch {
    return { role: 'USER', nombre: 'Estudiante Universitario' };
  }
}

export default function Sidebar() {
  const navigate = useNavigate();
  const sesion = obtenerSesion();
  const role = sesion.role || 'USER';
  const isAdmin = role === 'ADMIN';
  const displayName = sesion.nombre;

  const handleLogout = () => {
    localStorage.removeItem('sesion_deportes');
    localStorage.removeItem('accessToken');
    localStorage.removeItem('userRole');
    navigate('/login', { replace: true });
  };

  return (
    <aside className="sidebar">
      <div>
        {/* Logo Silbato Deportivo Verde (#97D07B) + Gestión Deportiva */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            marginBottom: 28,
            paddingLeft: 4,
          }}
        >
          <svg
            width="38"
            height="38"
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M21 15C13.8203 15 8 20.8203 8 28C8 35.1797 13.8203 41 21 41C27.5 41 32.88 36.23 33.84 30H35V22L42 18.5L39.5 13L25.5 19.5C24.1 16.8 22.65 15 21 15Z"
              stroke="#97D07B"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M28 18.3L30.5 23.2"
              stroke="#97D07B"
              strokeWidth="2.8"
              strokeLinecap="round"
            />
            <circle cx="19.5" cy="28" r="4.5" stroke="#97D07B" strokeWidth="2.5" />
          </svg>

          <div style={{ lineHeight: 1.15 }}>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#FFFFFF' }}>Gestión</div>
            <div style={{ fontWeight: 700, fontSize: 16, color: '#FFFFFF' }}>Deportiva</div>
          </div>
        </div>

        {/* Enlaces de navegación */}
        <nav>
          <NavLink
            to="/inventario"
            className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
          >
            <Home size={19} />
            Inicio
          </NavLink>

          {!isAdmin && (
            <NavLink
              to="/mis-solicitudes"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <HandHelping size={19} />
              Mis solicitudes
            </NavLink>
          )}

          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              <ShieldCheck size={19} />
              Panel Administración
            </NavLink>
          )}
        </nav>
      </div>

      {/* Pie del Sidebar: Ícono de usuario + Nombre + Badge de Rol + Cerrar Sesión */}
      <div style={{ borderTop: '1px solid rgba(255,255,255,0.15)', paddingTop: 14 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            backgroundColor: 'rgba(255,255,255,0.06)',
            borderRadius: 10,
            padding: '10px',
            marginBottom: 10,
          }}
        >
          <User size={18} color="#E4E4E4" style={{ flexShrink: 0 }} />
          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: '#FFFFFF',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {displayName}
            </div>
            <span
              className={`badge ${isAdmin ? 'badge-admin' : 'badge-user'}`}
              style={{ marginTop: 4 }}
            >
              {role}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="btn btn-ghost"
          style={{ width: '100%' }}
        >
          <LogOut size={16} /> Cerrar Sesión
        </button>
      </div>
    </aside>
  );
}