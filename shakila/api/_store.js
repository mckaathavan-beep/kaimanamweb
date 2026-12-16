import { list, put, del } from '@vercel/blob';
import { useSB, sb } from './_sb.js';

const P = 'shakila/bookings/';

export async function allBookings() {
  if (useSB()) return (await sb('/rest/v1/bookings?select=*&order=created.desc&limit=5000')) || [];
  const out = [];
  let cursor;
  do {
    const r = await list({ prefix: P, limit: 500, cursor });
    const got = await Promise.all(r.blobs.map(async (b) => {
      try { const x = await fetch(b.url + '?t=' + Date.now()); return x.ok ? await x.json() : null; } catch { return null; }
    }));
    out.push(...got.filter(Boolean));
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return out;
}

export async function saveBooking(b) {
  if (useSB()) {
    await sb('/rest/v1/bookings?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: b });
    return;
  }
  return put(P + b.id + '.json', JSON.stringify(b), {
    access: 'public', addRandomSuffix: false, allowOverwrite: true,
    contentType: 'application/json', cacheControlMaxAge: 0,
  });
}

export async function removeBooking(id) {
  if (useSB()) { await sb('/rest/v1/bookings?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }); return; }
  const r = await list({ prefix: P + id + '.json', limit: 1 });
  if (r.blobs.length) await del(r.blobs.map((b) => b.url));
}

export const clip = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]+/g, ' ').trim().slice(0, n);
export const STATUS = ['new', 'confirmed', 'done', 'cancelled', 'no-show'];
