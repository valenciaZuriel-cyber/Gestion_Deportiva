import { useState, useEffect, useCallback } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import Inventory from './pages/Inventory';
import MyLoans from './pages/MyLoans';
import AdminPanel from './pages/AdminPanel';

function leerSesionValida() {
  try {
    const raw = localStorage.getItem('sesion_deportes');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const token = parsed?.token || parsed?.accessToken;
    if (!token || typeof token !== 'string') return null;

    const rolNormalizado = String(
      parsed?.role || parsed?.rol || parsed?.user?.rol || parsed?.user?.role || 'USER'
    ).toUpperCase();

    return {
      ...parsed,
      role: rolNormalizado,
      rol: rolNormalizado,
    };
  } catch {
    localStorage.removeItem('sesion_deportes');
    return null;
  }
}

export default function App() {
  const [sesion, setSesion] = useState(() => leerSesionValida());
  const location = useLocation();

  const sincronizarSesion = useCallback(() => {
    setSesion(leerSesionValida());
  }, []);

  useEffect(() => {
    sincronizarSesion();
  }, [location.pathname, sincronizarSesion]);

  const estaAutenticado = Boolean(sesion?.token || sesion?.accessToken);
  const esAdmin = sesion?.role === 'ADMIN';
  const rutaInicio = esAdmin ? '/admin' : '/inventario';

  return (
    <Routes>
      {/* Rutas Públicas */}
      <Route
        path="/"
        element={
          estaAutenticado ? (
            <Navigate to={rutaInicio} replace />
          ) : (
            <Login onLoginSuccess={sincronizarSesion} />
          )
        }
      />
      <Route
        path="/login"
        element={
          estaAutenticado ? (
            <Navigate to={rutaInicio} replace />
          ) : (
            <Login onLoginSuccess={sincronizarSesion} />
          )
        }
      />
      <Route
        path="/registro"
        element={
          estaAutenticado ? <Navigate to={rutaInicio} replace /> : <Register />
        }
      />

      {/* Rutas Protegidas */}
      <Route
        path="/inventario"
        element={
          estaAutenticado ? <Inventory /> : <Navigate to="/login" replace />
        }
      />

      {/* Mis solicitudes: solo USER (si entra ADMIN, vuelve a /admin) */}
      <Route
        path="/mis-solicitudes"
        element={
          !estaAutenticado ? (
            <Navigate to="/login" replace />
          ) : esAdmin ? (
            <Navigate to="/admin" replace />
          ) : (
            <MyLoans />
          )
        }
      />

      {/* Panel exclusivo de ADMIN */}
      <Route
        path="/admin"
        element={
          !estaAutenticado ? (
            <Navigate to="/login" replace />
          ) : esAdmin ? (
            <AdminPanel />
          ) : (
            <Navigate to="/inventario" replace />
          )
        }
      />

      <Route
        path="*"
        element={
          <Navigate to={estaAutenticado ? rutaInicio : '/login'} replace />
        }
      />
    </Routes>
  );
}