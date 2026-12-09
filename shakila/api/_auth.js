import { createHmac, timingSafeEqual } from 'node:crypto';

export function tokenFor(password) {
  return createHmac('sha256', password).update('shakila-admin-v1').digest('hex');
}

export function isAdmin(req) {
  const pw = process.env.ADMIN_PASSWORD;
  if (!pw) return false;
  const h = req.headers['authorization'] || '';
  const got = h.startsWith('Bearer ') ? h.slice(7) : '';
  const want = tokenFor(pw);
  if (got.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(want));
}

export async function readBody(req, limit) {
  const chunks = [];
  let n = 0;
  for await (const c of req) {
    n += c.length;
    if (n > limit) { const e = new Error('too large'); e.status = 413; throw e; }
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}
