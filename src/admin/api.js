/** Client de l'API d'administration */
const HEADERS = { 'X-Requested-With': 'portfolio-admin' };

export class ApiError extends Error {
  constructor(status, message, fields) { super(message); this.status = status; this.fields = fields; }
}

/* Une session expirée renvoie partout vers l'écran de connexion */
export const onUnauthorized = { handler: null };

export async function request(method, url, body, { raw = false } = {}) {
  const isForm = body instanceof FormData;
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: { ...HEADERS, ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });
  if (raw && res.ok) return res;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && !url.includes('/auth/login') && !url.includes('/auth/password')) onUnauthorized.handler?.();
    throw new ApiError(res.status, data.error || `Erreur ${res.status}`, data.fields);
  }
  return data;
}

export const api = {
  get: url => request('GET', url),
  post: (url, body) => request('POST', url, body),
  put: (url, body) => request('PUT', url, body),
  patch: (url, body) => request('PATCH', url, body),
  del: url => request('DELETE', url),
  upload: files => {
    const fd = new FormData();
    for (const f of files) fd.append('files', f);
    return request('POST', '/api/admin/media', fd);
  },
};
