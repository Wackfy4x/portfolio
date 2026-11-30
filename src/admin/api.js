const HEADERS = { 'Content-Type': 'application/json', 'X-Requested-With': 'portfolio-admin' };

async function call(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: HEADERS,
    credentials: 'same-origin',
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Erreur ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  session: () => call('GET', '/api/session'),
  login: password => call('POST', '/api/login', { password }),
  logout: () => call('POST', '/api/logout'),
  load: async () => {
    const res = await fetch('/api/content', { cache: 'no-store' });
    if (!res.ok) throw new Error('Impossible de charger le contenu');
    return res.json();
  },
  save: content => call('PUT', '/api/content', content),
  upload: async file => {
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Lecture du fichier impossible'));
      reader.readAsDataURL(file);
    });
    const { url } = await call('POST', '/api/upload', { name: file.name, data });
    return url;
  },
};
