// Accept either the server origin or the full versioned API URL.
const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1')
  .replace(/\/+$/, '')
  .replace(/(?:\/api\/v1)?$/, '/api/v1');

export async function api(path, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    const err = new Error('Cannot reach the server. Check your connection and try again.');
    err.status = 0;
    throw err;
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }

  if (!res.ok) {
    const messages = data?.errors || data?.messages;
    const err = new Error(
      (Array.isArray(messages) && messages.join(', ')) || data?.message || `Request failed (${res.status})`
    );
    err.status = res.status;
    throw err;
  }
  return data;
}

// The backend may return { parcel }, { data: parcel } or the object itself — handle all three.
export const unwrap = (data, key) => data?.[key] ?? data?.data ?? data;
export const asList = (data, key) => {
  const value = unwrap(data, key);
  return Array.isArray(value) ? value : [];
};
