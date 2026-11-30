const BASE_URL = import.meta.env.VITE_API_URL || 'https://proyecto-idgs9-v1.onrender.com';
const APP_TOKEN = import.meta.env.VITE_API_APP_TOKEN || '';

const MENSAJE_CUENTA_DESACTIVADA =
  'Tu cuenta está desactivada. Comunícate con el administrador.';

function esCuentaDesactivada(data, detalleError = '') {
  const texto = String(detalleError).toLowerCase();
  const estatus = String(
    data?.estatus ?? data?.estado ?? data?.user?.estatus ?? data?.user?.estado ?? ''
  ).toUpperCase();

  return (
    texto.includes('desactivad') ||
    texto.includes('inactiv') ||
    texto.includes('suspendid') ||
    texto.includes('bloquead') ||
    texto.includes('disabled') ||
    texto.includes('inactive') ||
    data?.activo === false ||
    data?.active === false ||
    data?.user?.activo === false ||
    data?.user?.active === false ||
    estatus === 'INACTIVO' ||
    estatus === 'DESACTIVADO' ||
    estatus === 'INACTIVE' ||
    estatus === 'DISABLED'
  );
}

async function request(endpoint, options = {}) {
  const sesionRaw = localStorage.getItem('sesion_deportes');
  let sesion = {};
  try {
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
  const detalleError = data?.message || data?.error || data?.detail || '';
  const esLogin = endpoint.includes('/auth/login');

  if (esCuentaDesactivada(data, detalleError)) {
    localStorage.removeItem('sesion_deportes');
    if (
      !esLogin &&
      typeof window !== 'undefined' &&
      window.location.pathname !== '/login' &&
      window.location.pathname !== '/'
    ) {
      window.location.replace('/login');
    }
    throw new Error(MENSAJE_CUENTA_DESACTIVADA);
  }

  if (response.status === 401) {
    localStorage.removeItem('sesion_deportes');
    if (!esLogin && window.location.pathname !== '/login' && window.location.pathname !== '/') {
      window.location.replace('/login');
    }
    throw new Error(
      esLogin
        ? 'Correo o contraseña incorrectos (401).'
        : 'Sesión expirada o no autorizada (401).'
    );
  }

  if (response.status === 403) {
    throw new Error(detalleError || 'Acceso restringido (403).');
  }

  if (!response.ok) {
    throw new Error(detalleError || `Error HTTP ${response.status}`);
  }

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