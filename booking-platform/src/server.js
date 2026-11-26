'use strict';
const path = require('node:path');
const crypto = require('node:crypto');
const express = require('express');
const { db, tx, audit, hashPassword, verifyPassword, getSecret } = require('./db');
const B = require('./bookings');
const T = require('./time');

const app = express();
const IS_PROD = process.env.NODE_ENV === 'production';
if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? 1 : process.env.TRUST_PROXY);
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

// ---------- security headers ------------------------------------------------
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
      "font-src https://fonts.gstatic.com; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  });
  if (IS_PROD) res.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  next();
});

// ---------- tiny in-memory rate limiter ------------------------------------
function rateLimit({ windowMs, max, key = (req) => req.ip, message = 'Too many requests. Please try again shortly.' }) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) if (v.reset < now) hits.delete(k); }, windowMs).unref();
  return (req, res, next) => {
    if (process.env.RATE_LIMIT_DISABLED === '1') return next();
    const k = key(req); const now = Date.now();
    let h = hits.get(k);
    if (!h || h.reset < now) { h = { n: 0, reset: now + windowMs }; hits.set(k, h); }
    if (++h.n > max) {
      res.set('Retry-After', Math.ceil((h.reset - now) / 1000));
      return res.status(429).json({ error: message });
    }
    next();
  };
}
const limitReads = rateLimit({ windowMs: 60_000, max: 120 });
const limitWrites = rateLimit({ windowMs: 10 * 60_000, max: 20 });
const limitLookups = rateLimit({ windowMs: 10 * 60_000, max: 15 });
const limitLogin = rateLimit({ windowMs: 15 * 60_000, max: 10, message: 'Too many sign-in attempts. Try again in a few minutes.' });

// ---------- admin sessions (HMAC-signed, HttpOnly cookie) -------------------
const COOKIE = 'km_admin';
const SESSION_MS = 12 * 3600_000;
const sign = (payload) => {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const mac = crypto.createHmac('sha256', getSecret()).update(body).digest('base64url');
  return `${body}.${mac}`;
};
function verify(token) {
  if (!token || !token.includes('.')) return null;
  const [body, mac] = token.split('.');
  const exp = crypto.createHmac('sha256', getSecret()).update(body).digest('base64url');
  const a = Buffer.from(mac); const b = Buffer.from(exp);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.exp > Date.now() ? p : null;
  } catch (_) { return null; }
}
const parseCookies = (h = '') => Object.fromEntries(h.split(';').map((c) => c.trim().split('=')).filter((x) => x[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join('='))]));

function requireAdmin(req, res, next) {
  const s = verify(parseCookies(req.headers.cookie)[COOKIE]);
  const admin = s && db.prepare('SELECT id,username,name,role FROM admins WHERE id=? AND active=1').get(s.id);
  if (!admin) return res.status(401).json({ error: 'Please sign in' });
  // CSRF: state-changing admin calls must be JSON + carry our custom header (cookie is also SameSite=Strict).
  if (!['GET', 'HEAD'].includes(req.method) && req.get('X-Requested-With') !== 'km-admin')
    return res.status(403).json({ error: 'Blocked' });
  req.admin = admin; next();
}

// ---------- public API ------------------------------------------------------
const pub = express.Router();
pub.use(limitReads);

pub.get('/config', (req, res) => {
  const now = T.nowLocal();
  res.json({
    today: now.date, tz: T.TZ, occasions: B.OCCASIONS.filter(Boolean),
    outlets: B.listOutlets().map((o) => ({
      id: o.id, name: o.name, short: o.short, address: o.address, phone: o.phone, whatsapp: o.whatsapp, map_url: o.map_url,
      blurb: o.blurb, hours: o.hours, closed_days: o.closed_days, min_party: o.min_party, max_party: o.max_party,
      advance_days: o.advance_days, dining_minutes: o.dining_minutes, online_booking: o.online_booking,
      cancel_cutoff_minutes: o.cancel_cutoff_minutes,
    })),
  });
});

pub.get('/availability', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(B.availability(String(req.query.outlet || ''), String(req.query.date || ''), req.query.party));
});

pub.post('/reservations', limitWrites, (req, res) => {
  if (req.body && req.body.website) return res.status(201).json({ ok: true }); // honeypot field: silently drop bots
  const r = B.createReservation(req.body || {});
  res.status(201).json({ reservation: r });
});
pub.post('/reservations/lookup', limitLookups, (req, res) => {
  res.json({ reservation: B.guestLookup(req.body?.ref, req.body?.phone) });
});
pub.post('/reservations/cancel', limitLookups, (req, res) => {
  res.json({ reservation: B.guestCancel(req.body?.ref, req.body?.phone) });
});
app.use('/api', pub);

// ---------- admin API -------------------------------------------------------
const adm = express.Router();

adm.post('/login', limitLogin, (req, res) => {
  const { username, password } = req.body || {};
  const a = db.prepare('SELECT * FROM admins WHERE username=? AND active=1').get(String(username || '').trim());
  // Always run a hash comparison so response time does not reveal valid usernames.
  const ok = verifyPassword(String(password || ''), a ? a.pass_hash : 'scrypt$00$00') && a;
  if (!ok) { audit(String(username || '').slice(0, 40), 'login.fail', { ip: req.ip }); return res.status(401).json({ error: 'Incorrect username or password' }); }
  const token = sign({ id: a.id, exp: Date.now() + SESSION_MS });
  res.set('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_MS / 1000}${IS_PROD ? '; Secure' : ''}`);
  audit(a.username, 'login.ok', { ip: req.ip });
  res.json({ admin: { username: a.username, name: a.name, role: a.role } });
});
adm.post('/logout', (req, res) => {
  res.set('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
  res.json({ ok: true });
});

adm.use(requireAdmin);
adm.get('/me', (req, res) => res.json({ admin: req.admin, today: T.nowLocal().date, now_min: T.nowLocal().min }));

// -- reservations
function resFilters(q) {
  const where = []; const args = [];
  if (q.outlet) { where.push('r.outlet_id=?'); args.push(String(q.outlet)); }
  if (q.from && T.isDate(q.from)) { where.push('r.date>=?'); args.push(q.from); }
  if (q.to && T.isDate(q.to)) { where.push('r.date<=?'); args.push(q.to); }
  if (q.status && B.STATUSES.includes(q.status)) { where.push('r.status=?'); args.push(q.status); }
  if (q.q) {
    const like = `%${String(q.q).trim().slice(0, 40)}%`;
    where.push('(r.name LIKE ? OR r.phone LIKE ? OR r.ref LIKE ? OR r.email LIKE ?)'); args.push(like, like, like, like);
  }
  return { sql: where.length ? 'WHERE ' + where.join(' AND ') : '', args };
}
adm.get('/reservations', (req, res) => {
  const { sql, args } = resFilters(req.query);
  const rows = db.prepare(`SELECT r.*, t.label AS table_label FROM reservations r LEFT JOIN dining_tables t ON t.id=r.table_id
    ${sql} ORDER BY r.date, r.start_min, r.id LIMIT 1000`).all(...args);
  res.json({ reservations: rows.map((r) => ({ ...B.present(r, { withInternal: true }), table_label: r.table_label })) });
});
adm.get('/reservations/export.csv', (req, res) => {
  const { sql, args } = resFilters(req.query);
  const rows = db.prepare(`SELECT r.*, t.label AS table_label, o.short AS outlet FROM reservations r
    LEFT JOIN dining_tables t ON t.id=r.table_id JOIN outlets o ON o.id=r.outlet_id ${sql} ORDER BY r.date, r.start_min`).all(...args);
  const cols = ['ref', 'outlet', 'date', 'time', 'party', 'table_label', 'name', 'phone', 'email', 'occasion', 'notes', 'status', 'source', 'created_at'];
  // Prefix formula-trigger characters so spreadsheet apps never execute guest-supplied text.
  const esc = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\r\n');
  res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="kaimanam-reservations-${T.nowLocal().date}.csv"` });
  res.send('﻿' + csv);
});
adm.get('/reservations/:id(\\d+)', (req, res) => {
  const r = db.prepare('SELECT * FROM reservations WHERE id=?').get(Number(req.params.id));
  if (!r) throw new B.HttpError(404, 'Reservation not found');
  res.json({ reservation: B.present(r, { withInternal: true }) });
});
adm.get('/summary', (req, res) => {
  const outlet = String(req.query.outlet || ''); const date = T.isDate(req.query.date) ? req.query.date : T.nowLocal().date;
  const o = B.requireOutlet(outlet);
  const rows = db.prepare('SELECT status, party FROM reservations WHERE outlet_id=? AND date=?').all(outlet, date);
  const live = rows.filter((r) => B.ACTIVE.includes(r.status) || r.status === 'completed');
  const seatsTotal = db.prepare('SELECT COALESCE(SUM(seats),0) s, COUNT(*) c FROM dining_tables WHERE outlet_id=? AND active=1').get(outlet);
  const count = (s) => rows.filter((r) => r.status === s).length;
  res.json({
    date, outlet: o.id, bookings: live.length, covers: live.reduce((a, r) => a + r.party, 0),
    confirmed: count('confirmed'), seated: count('seated'), completed: count('completed'),
    cancelled: count('cancelled'), no_show: count('no_show'), tables: seatsTotal.c, seats: seatsTotal.s,
  });
});
adm.get('/timeline', (req, res) => {
  const o = B.requireOutlet(String(req.query.outlet || ''));
  const date = T.isDate(req.query.date) ? req.query.date : T.nowLocal().date;
  const tables = db.prepare('SELECT id,label,seats,area FROM dining_tables WHERE outlet_id=? AND active=1').all(o.id)
    .sort((a, b) => a.seats - b.seats || a.label.localeCompare(b.label, undefined, { numeric: true }));
  const rows = db.prepare(`SELECT id,ref,table_id,time,start_min,end_min,party,name,status FROM reservations
    WHERE outlet_id=? AND date=? AND status IN ('confirmed','seated','completed')`).all(o.id, date);
  res.json({ date, hours: o.hours, dining_minutes: o.dining_minutes, tables, reservations: rows });
});
adm.get('/availability', (req, res) => {
  res.json(B.availability(String(req.query.outlet || ''), String(req.query.date || ''), req.query.party, { admin: true }));
});
adm.post('/reservations', (req, res) => {
  res.status(201).json({ reservation: B.createReservation(req.body || {}, { admin: true, actor: req.admin.username }) });
});
adm.patch('/reservations/:id', (req, res) => {
  res.json({ reservation: B.updateReservation(Number(req.params.id), req.body || {}, { actor: req.admin.username }) });
});

// -- outlets & tables
adm.get('/outlets', (req, res) => {
  const outlets = B.listOutlets(true).map((o) => ({
    ...o, tables: db.prepare('SELECT * FROM dining_tables WHERE outlet_id=? ORDER BY active DESC, seats, id').all(o.id),
  }));
  res.json({ outlets });
});
function validHours(h) {
  if (!Array.isArray(h) || !h.length || h.length > 4) throw B.bad('Add at least one service period');
  let prev = -1;
  return h.map((s) => {
    if (!T.isTime(s.open) || !(T.isTime(s.close) || s.close === '24:00')) throw B.bad('Use HH:MM times for service hours');
    const o = T.toMin(s.open); const c = T.toMin(s.close);
    if (c <= o) throw B.bad('Closing time must be after opening time');
    if (o < prev) throw B.bad('Service periods must be in order and must not overlap');
    prev = c; return { open: s.open, close: s.close };
  });
}
const int = (v, min, max, label) => {
  const n = Number(v); if (!Number.isInteger(n) || n < min || n > max) throw B.bad(`${label} must be between ${min} and ${max}`); return n;
};
adm.put('/outlets/:id', (req, res) => {
  const o = B.requireOutlet(req.params.id); const b = req.body || {};
  const hours = validHours(b.hours ?? o.hours);
  const closed = (b.closed_days ?? o.closed_days).map((d) => int(d, 0, 6, 'Closed day'));
  const v = {
    slot: int(b.slot_minutes ?? o.slot_minutes, 10, 120, 'Slot interval'),
    dining: int(b.dining_minutes ?? o.dining_minutes, 30, 300, 'Dining duration'),
    minP: int(b.min_party ?? o.min_party, 1, 20, 'Minimum party'),
    maxP: int(b.max_party ?? o.max_party, 1, 60, 'Maximum party'),
    adv: int(b.advance_days ?? o.advance_days, 1, 365, 'Advance days'),
    lead: int(b.lead_minutes ?? o.lead_minutes, 0, 1440, 'Lead time'),
    last: int(b.last_seating_minutes ?? o.last_seating_minutes, 0, 300, 'Last seating buffer'),
    cancel: int(b.cancel_cutoff_minutes ?? o.cancel_cutoff_minutes, 0, 2880, 'Cancellation cut-off'),
  };
  if (v.minP > v.maxP) throw B.bad('Minimum party cannot exceed maximum');
  const phone = b.phone !== undefined ? B.normPhone(b.phone) : o.phone;
  db.prepare(`UPDATE outlets SET name=?,short=?,address=?,phone=?,whatsapp=?,map_url=?,blurb=?,hours_json=?,closed_days_json=?,
    slot_minutes=?,dining_minutes=?,min_party=?,max_party=?,advance_days=?,lead_minutes=?,last_seating_minutes=?,cancel_cutoff_minutes=?,
    online_booking=?,active=? WHERE id=?`)
    .run(B.clean(b.name ?? o.name, 80), B.clean(b.short ?? o.short, 40), B.clean(b.address ?? o.address, 240), phone,
      phone.replace(/\D/g, ''), B.clean(b.map_url ?? o.map_url, 500), B.clean(b.blurb ?? o.blurb, 200),
      JSON.stringify(hours), JSON.stringify([...new Set(closed)]), v.slot, v.dining, v.minP, v.maxP, v.adv, v.lead, v.last, v.cancel,
      (b.online_booking ?? o.online_booking) ? 1 : 0, (b.active ?? o.active) ? 1 : 0, o.id);
  audit(req.admin.username, 'outlet.update', { outlet: o.id });
  res.json({ outlet: B.getOutlet(o.id) });
});
adm.post('/outlets/:id/tables', (req, res) => {
  const o = B.requireOutlet(req.params.id);
  const label = B.clean(req.body?.label, 12); const seats = int(req.body?.seats, 1, 40, 'Seats');
  if (!label) throw B.bad('Table label required');
  try {
    const i = db.prepare('INSERT INTO dining_tables (outlet_id,label,seats,area) VALUES (?,?,?,?)').run(o.id, label, seats, B.clean(req.body?.area, 30));
    audit(req.admin.username, 'table.create', { outlet: o.id, label, seats });
    res.status(201).json({ table: db.prepare('SELECT * FROM dining_tables WHERE id=?').get(i.lastInsertRowid) });
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) throw new B.HttpError(409, 'A table with that label already exists');
    throw e;
  }
});
adm.patch('/tables/:id', (req, res) => {
  const t = db.prepare('SELECT * FROM dining_tables WHERE id=?').get(Number(req.params.id));
  if (!t) throw new B.HttpError(404, 'Table not found');
  const b = req.body || {};
  const seats = int(b.seats ?? t.seats, 1, 40, 'Seats');
  const active = (b.active ?? t.active) ? 1 : 0;
  if (!active && t.active) {
    const upcoming = db.prepare("SELECT COUNT(*) c FROM reservations WHERE table_id=? AND date>=? AND status IN ('confirmed','seated')").get(t.id, T.nowLocal().date).c;
    if (upcoming) throw new B.HttpError(409, `${upcoming} upcoming booking(s) use this table. Move them first, then disable it.`);
  }
  try {
    db.prepare('UPDATE dining_tables SET label=?, seats=?, area=?, active=? WHERE id=?')
      .run(B.clean(b.label ?? t.label, 12) || t.label, seats, B.clean(b.area ?? t.area, 30), active, t.id);
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) throw new B.HttpError(409, 'A table with that label already exists');
    throw e;
  }
  audit(req.admin.username, 'table.update', { id: t.id, ...b });
  res.json({ table: db.prepare('SELECT * FROM dining_tables WHERE id=?').get(t.id) });
});

// -- blackout dates
adm.get('/blackouts', (req, res) => {
  res.json({ blackouts: db.prepare('SELECT * FROM blackouts WHERE date>=? ORDER BY date').all(T.nowLocal().date) });
});
adm.post('/blackouts', (req, res) => {
  const { date, outlet_id, reason } = req.body || {};
  if (!T.isDate(date)) throw B.bad('Invalid date');
  if (outlet_id) B.requireOutlet(outlet_id);
  const i = db.prepare('INSERT INTO blackouts (outlet_id,date,reason) VALUES (?,?,?)').run(outlet_id || null, date, B.clean(reason, 120));
  audit(req.admin.username, 'blackout.create', { date, outlet_id });
  res.status(201).json({ id: i.lastInsertRowid });
});
adm.delete('/blackouts/:id', (req, res) => {
  db.prepare('DELETE FROM blackouts WHERE id=?').run(Number(req.params.id));
  audit(req.admin.username, 'blackout.delete', { id: req.params.id });
  res.json({ ok: true });
});

// -- account & audit
adm.post('/password', limitLogin, (req, res) => {
  const { current, next } = req.body || {};
  const a = db.prepare('SELECT * FROM admins WHERE id=?').get(req.admin.id);
  if (!verifyPassword(String(current || ''), a.pass_hash)) throw new B.HttpError(403, 'Current password is incorrect');
  if (String(next || '').length < 10) throw B.bad('New password must be at least 10 characters');
  db.prepare('UPDATE admins SET pass_hash=? WHERE id=?').run(hashPassword(next), a.id);
  audit(a.username, 'password.change', {});
  res.json({ ok: true });
});
adm.get('/audit', (req, res) => {
  res.json({ audit: db.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 200').all() });
});
app.use('/api/admin', adm);

// ---------- static + errors -------------------------------------------------
const PUB = path.join(__dirname, '..', 'public');
app.use('/admin', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
app.use(express.static(PUB, { extensions: ['html'], maxAge: IS_PROD ? '1h' : 0 }));
app.get('/healthz', (req, res) => { db.prepare('SELECT 1').get(); res.json({ ok: true }); });
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err instanceof B.HttpError) return res.status(err.status).json({ error: err.message, code: err.code });
  if (err.type === 'entity.parse.failed' || err.type === 'entity.too.large') return res.status(400).json({ error: 'Invalid request' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

const PORT = Number(process.env.PORT || 3000);
if (require.main === module) {
  app.listen(PORT, () => console.log(`Kai Manam bookings running → http://localhost:${PORT}  (admin: /admin)`));
}
module.exports = { app };
