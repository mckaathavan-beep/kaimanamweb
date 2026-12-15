import { randomBytes } from 'node:crypto';
import { readBody } from './_auth.js';
import { saveBooking, clip } from './_store.js';

// Public: a visitor submits a booking request. Saved with status "new".
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const d = JSON.parse((await readBody(req, 20_000)).toString() || '{}');
    if (d.website) return res.status(200).json({ ok: true }); // honeypot: bots fill this
    const b = {
      id: Date.now().toString(36) + randomBytes(5).toString('hex'),
      created: new Date().toISOString(),
      status: 'new',
      cat: d.cat === 'salon' ? 'salon' : 'makeup',
      service: clip(d.service, 200),
      items: clip(d.items, 800),
      date: /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : '',
      time: clip(d.time, 20),
      name: clip(d.name, 80),
      phone: clip(d.phone, 30),
      notes: clip(d.notes, 600),
      adminNote: '',
      source: 'website',
    };
    if (!b.name || !b.date) return res.status(400).json({ error: 'Name and date are needed' });
    await saveBooking(b);
    res.status(200).json({ ok: true, id: b.id });
  } catch (e) {
    res.status(e.status || 500).json({ error: 'Could not save' });
  }
}
