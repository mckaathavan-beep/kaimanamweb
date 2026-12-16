// Supabase helper (server only). Uses the SECRET key, never exposed to the browser.
const URL_ = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const KEY = process.env.SUPABASE_SECRET_KEY || '';
export const useSB = () => !!(URL_ && KEY);
export const publicBase = () => URL_ + '/storage/v1/object/public/photos/';

export async function sb(path, { method = 'GET', body, headers = {}, raw = false } = {}) {
  const r = await fetch(URL_ + path, {
    method,
    headers: { apikey: KEY, ...(raw ? {} : { 'Content-Type': 'application/json' }), ...headers },
    body: body == null ? undefined : (raw ? body : JSON.stringify(body)),
  });
  const t = await r.text();
  if (!r.ok) { const e = new Error('Supabase ' + r.status + ': ' + t.slice(0, 200)); e.status = r.status; throw e; }
  try { return t ? JSON.parse(t) : null; } catch { return t; }
}
