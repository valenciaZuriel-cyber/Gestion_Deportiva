const BASE_URL = import.meta.env.VITE_API_URL || 'https://proyecto-idgs9-v1.onrender.com';
const APP_TOKEN = import.meta.env.VITE_API_APP_TOKEN || '';

function cerrarSesionYRedirigir(motivo = '') {
  localStorage.removeItem('sesion_deportes');
  if (motivo) {
    sessionStorage.setItem('auth_notice', motivo);
  }
  if (window.location.pathname !== '/login' && window.location.pathname !== '/') {
    window.location.replace('/login');
  }
}

async function request(endpoint, options = {}) {
  let sesion = {};
  try {
    const sesionRaw = localStorage.getItem('sesion_deportes');
    sesion = sesionRaw ? JSON.parse(sesionRaw) : {};
  } catch {
    sesion = {};
  }

  const headers = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  if (APP_TOKEN) {
    headers['x-api-token'] = APP_TOKEN;
  }

  const userToken = sesion.token || sesion.accessToken;
  if (userToken) {
    headers.Authorization = `Bearer ${userToken}`;
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => null);
  const detalle = String(data?.message || data?.error || '').toLowerCase();
  const esLogin = endpoint.includes('/auth/login');
  const esEndpointAdminUsuarios = /\/api\/users\/\d+\/(status|role)/.test(endpoint);

  // 401: Sesión inválida, expirada o cuenta desactivada del usuario actual
  if (response.status === 401) {
    const esDesactivada = detalle.includes('desactivad') || detalle.includes('inactiv');
    const mensaje = esDesactivada
      ? 'Tu cuenta está desactivada. Contacta a Coordinación Deportiva.'
      : esLogin
        ? data?.message || 'Correo o contraseña incorrectos (401).'
        : 'Sesión expirada o no autorizada (401).';

    if (!esLogin) {
      cerrarSesionYRedirigir(mensaje);
    }
    throw new Error(mensaje);
  }

  // 403: Sin permisos o cuenta desactivada del usuario que hace la petición
  if (response.status === 403) {
    const esDesactivada = detalle.includes('desactivad') || detalle.includes('inactiv');
    if (esDesactivada && !esLogin && !esEndpointAdminUsuarios) {
      const msg = 'Tu cuenta ha sido desactivada. Contacta a Coordinación Deportiva.';
      cerrarSesionYRedirigir(msg);
      throw new Error(msg);
    }
    throw new Error(data?.message || 'Acceso restringido (403).');
  }

  if (!response.ok) {
    throw new Error(data?.message || `Error HTTP ${response.status}`);
  }

  // Si response.ok es true (200 OK), nunca cerramos la sesión del ADMIN actual
  return data;
}

export const apiFetch = {
  get: (endpoint) => request(endpoint, { method: 'GET' }),
  post: (endpoint, body) => request(endpoint, { method: 'POST', body: JSON.stringify(body) }),
  put: (endpoint, body) => request(endpoint, { method: 'PUT', body: JSON.stringify(body) }),
  patch: (endpoint, body) => request(endpoint, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (endpoint) => request(endpoint, { method: 'DELETE' }),
};

export default apiFetch;