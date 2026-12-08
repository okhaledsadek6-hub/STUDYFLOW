const BASE = import.meta.env.VITE_API_URL || '';
let accessToken = null;
let onAuthLost = () => {};
let refreshing = null;

export class ApiError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}

export const getToken = () => accessToken;
export const setAuthLostHandler = fn => { onAuthLost = fn; };
export const fileUrl = url => (url && url.startsWith('/') ? `${BASE}${url}` : url);
export const apiBase = BASE;

// One refresh request at a time, shared by every call that hit a 401.
function refresh() {
  if (!refreshing) {
    refreshing = fetch(`${BASE}/api/v1/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then(async r => {
        if (!r.ok) throw new Error('refresh failed');
        const d = await r.json();
        accessToken = d.accessToken;
        return d;
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

function send(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';
  return fetch(`${BASE}/api/v1${path}`, { method, headers, credentials: 'include', body: body ? (isForm ? body : JSON.stringify(body)) : undefined });
}

async function request(path, opts = {}) {
  let res = await send(path, opts);
  if (res.status === 401 && !path.startsWith('/auth/')) {
    try { await refresh(); } catch { onAuthLost(); throw new ApiError(401, 'Your session expired. Please log in again.'); }
    res = await send(path, opts);
  }
  if (opts.blob) {
    if (!res.ok) throw new ApiError(res.status, 'Download failed.');
    return res.blob();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.message || 'Request failed.', data.details);
  return data;
}

export const qs = obj => {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => { if (v !== '' && v !== undefined && v !== null) p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const api = {
  get: path => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: path => request(path, { method: 'DELETE' }),
  blob: path => request(path, { blob: true })
};

export async function bootstrapSession() {
  try { return (await refresh()).user; } catch { return null; }
}
export const setSession = token => { accessToken = token; };
