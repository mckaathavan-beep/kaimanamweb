import { tokenFor, readBody } from './_auth.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return res.status(500).json({ error: 'ADMIN_PASSWORD is not set in Vercel' });
  let given = '';
  try { given = JSON.parse((await readBody(req, 4096)).toString() || '{}').password || ''; } catch { /* ignore */ }
  await new Promise((r) => setTimeout(r, 400)); // slow down guessing
  if (given !== pw) return res.status(401).json({ error: 'Wrong password' });
  res.status(200).json({ token: tokenFor(pw) });
}
