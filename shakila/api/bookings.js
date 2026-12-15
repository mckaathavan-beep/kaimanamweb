import { randomBytes } from 'node:crypto';
import { isAdmin, readBody } from './_auth.js';
import { allBookings, saveBooking, removeBooking, clip, STATUS } from './_store.js';

// Admin only: list, create, update, delete bookings.
export default async function handler(req, res) {
  if (!isAdmin(req)) return res.status(401).json({ error: 'Not allowed' });
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const all = await allBookings();
      all.sort((a, b) => (b.created || '').localeCompare(a.created || ''));
      return res.status(200).json({ bookings: all });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'GET or POST' });
    const d = JSON.parse((await readBody(req, 20_000)).toString() || '{}');
    if (d.action === 'delete') { await removeBooking(clip(d.id, 40).replace(/[^a-z0-9]/gi, '')); return res.status(200).json({ ok: true }); }
    if (d.action === 'create') {
      const b = {
        id: Date.now().toString(36) + randomBytes(5).toString('hex'), created: new Date().toISOString(),
        status: STATUS.includes(d.status) ? d.status : 'confirmed',
        cat: d.cat === 'salon' ? 'salon' : 'makeup', service: clip(d.service, 200), items: '',
        date: /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : '', time: clip(d.time, 20),
        name: clip(d.name, 80), phone: clip(d.phone, 30), notes: clip(d.notes, 600), adminNote: clip(d.adminNote, 600), source: 'manual',
      };
      if (!b.name || !b.date) return res.status(400).json({ error: 'Name and date are needed' });
      await saveBooking(b);
      return res.status(200).json({ ok: true, booking: b });
    }
    if (d.action === 'update') {
      const id = clip(d.id, 40).replace(/[^a-z0-9]/gi, '');
      const cur = (await allBookings()).find((x) => x.id === id);
      if (!cur) return res.status(404).json({ error: 'Not found' });
      const p = d.patch || {};
      if (p.status && STATUS.includes(p.status)) cur.status = p.status;
      for (const [k, n] of [['name', 80], ['phone', 30], ['service', 200], ['time', 20], ['notes', 600], ['adminNote', 600]]) if (k in p) cur[k] = clip(p[k], n);
      if (p.date && /^\d{4}-\d{2}-\d{2}$/.test(p.date)) cur.date = p.date;
      if (p.cat) cur.cat = p.cat === 'salon' ? 'salon' : 'makeup';
      cur.updated = new Date().toISOString();
      await saveBooking(cur);
      return res.status(200).json({ ok: true, booking: cur });
    }
    res.status(400).json({ error: 'Unknown action' });
  } catch (e) {
    res.status(e.status || 500).json({ error: 'Failed' });
  }
}
