// The Vite development proxy connects to localhost:3000.
// On Vercel, set VITE_API_URL to your deployed backend URL.
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export async function api(path, options = {}) {
  let response;
  try {
    response = await fetch(API_URL + '/api/' + path, {
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers },
    });
  } catch {
    throw new Error('Could not reach the Vixara backend. If it is waking up on Render, please wait ~30 seconds and try again.');
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new Error(data?.error || 'Service unavailable. Please try again later.');
  }
  return data;
}
export const post = (path, body) => api(path, {method: 'POST', body: JSON.stringify(body)});
