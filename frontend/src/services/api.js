import { API_BASE } from '../config';

async function request(path, options = {}) {
  const token = localStorage.getItem('lp_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error('Cannot reach the library server. If it was idle, wait a minute and try again.');
  }
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    if (res.status === 413) throw new Error('Cover image is too large. Please choose an image under 2MB.');
    // An ended session (not a wrong password) signs the person out everywhere in the app.
    if (res.status === 401 && token && !path.startsWith('/auth/')) {
      localStorage.removeItem('lp_token');
      localStorage.removeItem('lp_user');
      window.dispatchEvent(new Event('lp:session-ended'));
    }
    const error = new Error(data.error || 'Something went wrong');
    error.code = data.code;
    error.status = res.status;
    throw error;
  }
  return data;
}

export const api = {
  get: (path) => request(path, { method: 'GET' }),
  post: (path, body) => request(path, { method: 'POST', body: JSON.stringify(body) }),
  put: (path, body) => request(path, { method: 'PUT', body: JSON.stringify(body || {}) }),
  del: (path) => request(path, { method: 'DELETE' }),
};
