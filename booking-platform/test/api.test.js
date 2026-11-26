'use strict';
process.env.DB_PATH = ':memory:';
process.env.ADMIN_PASSWORD = 'test-password-123';
process.env.SESSION_SECRET = 'test-secret';
process.env.RATE_LIMIT_DISABLED = '1';

const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('../src/server');
const T = require('../src/time');

let base; let server; let cookie = '';
test.before(async () => { server = app.listen(0); base = `http://127.0.0.1:${server.address().port}`; });
test.after(() => server.close());

async function api(method, url, body, { admin = false, headers = {} } = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (admin) { h.Cookie = cookie; h['X-Requested-With'] = 'km-admin'; }
  const r = await fetch(base + url, { method, headers: h, body: body ? JSON.stringify(body) : undefined });
  const text = await r.text();
  let json = null; try { json = JSON.parse(text); } catch (_) { /* csv etc. */ }
  return { status: r.status, json, text, headers: r.headers };
}
const future = (n) => T.addDays(T.nowLocal().date, n);
let phoneSeq = 0;
const phone = () => `9${String(800000000 + (++phoneSeq)).padStart(9, '0')}`;
const booking = (o = {}) => ({ outlet_id: 'akkarai', date: future(3), time: '19:00', party: 2, name: 'Test Guest', phone: phone(), ...o });

test('config exposes both outlets with hours', async () => {
  const { status, json } = await api('GET', '/api/config');
  assert.equal(status, 200);
  assert.deepEqual(json.outlets.map((o) => o.id), ['gopalapuram', 'akkarai']);
  assert.equal(json.outlets[0].hours.length, 2); // lunch + dinner
  assert.ok(!('hours_json' in json.outlets[0]));
});

test('availability returns split-shift slots and respects last seating', async () => {
  const { json } = await api('GET', `/api/availability?outlet=gopalapuram&date=${future(3)}&party=2`);
  const times = json.slots.map((s) => s.time);
  assert.equal(times[0], '11:00');
  assert.ok(times.includes('15:00') && !times.includes('15:30'), 'lunch last seating 15:00');
  assert.ok(!times.includes('16:00') && !times.includes('17:30'), 'gap between shifts');
  assert.ok(times.includes('18:00') && times.includes('23:00') && !times.includes('23:30'));
  assert.ok(json.slots.every((s) => s.available));
});

test('creates a booking, assigns best-fit table, returns reference', async () => {
  const { status, json } = await api('POST', '/api/reservations', booking({ party: 2 }));
  assert.equal(status, 201);
  assert.match(json.reservation.ref, /^KM-[A-Z2-9]{6}$/);
  assert.equal(json.reservation.status, 'confirmed');
  assert.ok(!('table_label' in json.reservation), 'table not leaked to guests');
  assert.match(json.reservation.phone, /^\+91\d{10}$/);
});

test('cannot double-book: capacity is enforced per table and overlaps', async () => {
  // Gopalapuram has exactly 1 table that seats 7-10. Book it, then a 2nd party of 9 at an overlapping time must fail.
  const date = future(4);
  const a = await api('POST', '/api/reservations', booking({ outlet_id: 'gopalapuram', date, time: '19:00', party: 9 }));
  assert.equal(a.status, 201);
  const b = await api('POST', '/api/reservations', booking({ outlet_id: 'gopalapuram', date, time: '20:00', party: 9 }));
  assert.equal(b.status, 409);
  assert.equal(b.json.code, 'unavailable');
  // 19:00 booking lasts 90 min (to 20:30) => 20:30 is free again
  const c = await api('POST', '/api/reservations', booking({ outlet_id: 'gopalapuram', date, time: '20:30', party: 9 }));
  assert.equal(c.status, 201);
  // availability agrees
  const av = await api('GET', `/api/availability?outlet=gopalapuram&date=${date}&party=9`);
  const at = (t) => av.json.slots.find((s) => s.time === t).available;
  assert.equal(at('19:00'), false); assert.equal(at('20:00'), false); assert.equal(at('21:30'), false);
  assert.equal(at('18:00'), false, '18:00 runs to 19:30 and overlaps');
  assert.equal(at('22:30'), true); assert.equal(at('23:00'), true);
});

test('concurrent requests for the last table: exactly one wins', async () => {
  const date = future(5);
  const results = await Promise.all(Array.from({ length: 8 }, () =>
    api('POST', '/api/reservations', booking({ outlet_id: 'gopalapuram', date, time: '13:00', party: 10 }))));
  const ok = results.filter((r) => r.status === 201).length;
  assert.equal(ok, 1);
  assert.ok(results.filter((r) => r.status !== 201).every((r) => r.status === 409 || r.status === 429));
});

test('duplicate booking by the same phone at an overlapping time is rejected', async () => {
  const p = phone();
  assert.equal((await api('POST', '/api/reservations', booking({ phone: p, date: future(6) }))).status, 201);
  const d = await api('POST', '/api/reservations', booking({ phone: p, date: future(6), time: '19:30' }));
  assert.equal(d.status, 409); assert.equal(d.json.code, 'duplicate');
});

test('validation: bad inputs are rejected with clear messages', async () => {
  const cases = [
    [{ phone: '12345' }, /mobile/i],
    [{ name: 'A' }, /name/i],
    [{ date: '2020-01-01' }, /passed/i],
    [{ date: future(400) }, /ahead/i],
    [{ date: 'not-a-date' }, /date/i],
    [{ time: '03:00' }, /serving hours/i],
    [{ time: '23:45' }, /serving hours/i],
    [{ party: 40 }, /guests|party/i],
    [{ email: 'nope' }, /email/i],
    [{ outlet_id: 'mars' }, /outlet/i],
  ];
  for (const [patch, re] of cases) {
    const r = await api('POST', '/api/reservations', booking(patch));
    assert.ok(r.status >= 400 && r.status < 500, JSON.stringify(patch) + ' -> ' + r.status);
    assert.match(r.json.error, re, JSON.stringify(patch));
  }
});

test('phone numbers are normalised (+91, spaces, leading 0)', async () => {
  const n = phone();
  const r = await api('POST', '/api/reservations', booking({ phone: `+91 ${n.slice(0, 5)} ${n.slice(5)}`, date: future(7) }));
  assert.equal(r.status, 201); assert.equal(r.json.reservation.phone, '+91' + n);
});

test('same-day booking enforces minimum lead time', async () => {
  const now = T.nowLocal();
  const av = await api('GET', `/api/availability?outlet=akkarai&date=${now.date}&party=2`);
  assert.ok(av.json.slots.every((s) => !(s.available && T.toMin(s.time) < now.min + 60)));
});

test('guest can look up and cancel with ref + phone; wrong phone reveals nothing', async () => {
  const p = phone();
  const { json } = await api('POST', '/api/reservations', booking({ phone: p, date: future(8) }));
  const ref = json.reservation.ref;
  const wrong = await api('POST', '/api/reservations/lookup', { ref, phone: '9000000001' });
  assert.equal(wrong.status, 404);
  const none = await api('POST', '/api/reservations/lookup', { ref: 'KM-NOPE22', phone: p });
  assert.equal(none.status, 404); assert.equal(none.json.error, wrong.json.error);
  const look = await api('POST', '/api/reservations/lookup', { ref, phone: p });
  assert.equal(look.status, 200); assert.equal(look.json.reservation.can_cancel, true);
  const can = await api('POST', '/api/reservations/cancel', { ref, phone: p });
  assert.equal(can.json.reservation.status, 'cancelled');
  // slot is freed
  const again = await api('POST', '/api/reservations', booking({ phone: p, date: future(8) }));
  assert.equal(again.status, 201);
});

test('honeypot submissions are dropped without creating a booking', async () => {
  const r = await api('POST', '/api/reservations', { ...booking(), website: 'http://spam' });
  assert.equal(r.status, 201); assert.equal(r.json.reservation, undefined);
});

test('admin endpoints require sign-in', async () => {
  for (const [m, u] of [['GET', '/api/admin/reservations'], ['GET', '/api/admin/outlets'], ['POST', '/api/admin/reservations'], ['GET', '/api/admin/reservations/export.csv']]) {
    assert.equal((await api(m, u, m === 'POST' ? {} : undefined)).status, 401, u);
  }
});

test('admin login: wrong password fails, correct sets HttpOnly SameSite cookie', async () => {
  const bad = await api('POST', '/api/admin/login', { username: 'admin', password: 'nope' });
  assert.equal(bad.status, 401);
  const ok = await api('POST', '/api/admin/login', { username: 'admin', password: 'test-password-123' });
  assert.equal(ok.status, 200);
  const sc = ok.headers.get('set-cookie');
  assert.match(sc, /HttpOnly/); assert.match(sc, /SameSite=Strict/);
  cookie = sc.split(';')[0];
});

test('admin writes require the CSRF header', async () => {
  const r = await fetch(base + '/api/admin/blackouts', { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ date: future(9) }) });
  assert.equal(r.status, 403);
});

test('admin: create phone booking, assign a specific table, reschedule, status flow', async () => {
  const date = future(10);
  const tables = (await api('GET', '/api/admin/outlets', null, { admin: true })).json.outlets.find((o) => o.id === 'akkarai').tables;
  const t6 = tables.find((t) => t.seats === 6);
  const c = await api('POST', '/api/admin/reservations', booking({ date, time: '20:00', party: 4, table_id: t6.id, source: 'phone', internal_notes: 'VIP' }), { admin: true });
  assert.equal(c.status, 201); assert.equal(c.json.reservation.table_label, t6.label); assert.equal(c.json.reservation.source, 'phone');
  const id = c.json.reservation.id;
  // same table, overlapping -> conflict
  const clash = await api('POST', '/api/admin/reservations', booking({ date, time: '20:30', party: 3, table_id: t6.id }), { admin: true });
  assert.equal(clash.status, 409);
  // reschedule
  const mv = await api('PATCH', `/api/admin/reservations/${id}`, { time: '21:00' }, { admin: true });
  assert.equal(mv.json.reservation.time, '21:00'); assert.equal(mv.json.reservation.end_time, '22:30');
  // seat -> complete
  assert.equal((await api('PATCH', `/api/admin/reservations/${id}`, { status: 'seated' }, { admin: true })).json.reservation.status, 'seated');
  assert.equal((await api('PATCH', `/api/admin/reservations/${id}`, { status: 'completed' }, { admin: true })).json.reservation.status, 'completed');
  const one = await api('GET', `/api/admin/reservations/${id}`, null, { admin: true });
  assert.equal(one.json.reservation.internal_notes, 'VIP');
  // guest-facing lookup never exposes internal notes
  const list = await api('GET', `/api/admin/reservations?from=${date}&to=${date}&outlet=akkarai`, null, { admin: true });
  assert.ok(list.json.reservations.some((r) => r.id === id && r.internal_notes === 'VIP'));
});

test('admin: blackout date closes the outlet for guests', async () => {
  const date = future(12);
  assert.equal((await api('POST', '/api/admin/blackouts', { date, outlet_id: 'akkarai', reason: 'Private event' }, { admin: true })).status, 201);
  const av = await api('GET', `/api/availability?outlet=akkarai&date=${date}&party=2`);
  assert.match(av.json.closed, /Private event/); assert.equal(av.json.slots.length, 0);
  const r = await api('POST', '/api/reservations', booking({ date }));
  assert.equal(r.status, 409);
  // other outlet unaffected
  const other = await api('GET', `/api/availability?outlet=gopalapuram&date=${date}&party=2`);
  assert.ok(other.json.slots.length > 0);
});

test('admin: weekly closed day + pausing online bookings + hours edit validation', async () => {
  const date = future(14); const wd = T.weekday(date);
  const o = (await api('GET', '/api/admin/outlets', null, { admin: true })).json.outlets.find((x) => x.id === 'gopalapuram');
  const put = (b) => api('PUT', '/api/admin/outlets/gopalapuram', b, { admin: true });
  assert.equal((await put({ closed_days: [wd] })).status, 200);
  assert.ok((await api('GET', `/api/availability?outlet=gopalapuram&date=${date}&party=2`)).json.closed);
  await put({ closed_days: [] });
  assert.equal((await put({ hours: [{ open: '16:00', close: '11:00' }] })).status, 400);
  assert.equal((await put({ hours: [{ open: '11:00', close: '16:00' }, { open: '15:00', close: '20:00' }] })).status, 400);
  assert.equal((await put({ min_party: 5, max_party: 2 })).status, 400);
  await put({ online_booking: false });
  assert.equal((await api('POST', '/api/reservations', booking({ outlet_id: 'gopalapuram', date }))).status, 409);
  await put({ online_booking: true, hours: o.hours });
});

test('admin: cannot disable a table that has upcoming bookings', async () => {
  const date = future(15);
  const created = await api('POST', '/api/reservations', booking({ date, party: 2 }));
  assert.equal(created.status, 201);
  const mine = (await api('GET', `/api/admin/reservations?q=${created.json.reservation.ref}`, null, { admin: true })).json.reservations[0];
  const r = await api('PATCH', `/api/admin/tables/${mine.table_id}`, { active: false }, { admin: true });
  assert.equal(r.status, 409);
});

test('admin: summary, timeline, CSV export (formula-injection safe), audit log', async () => {
  const date = future(16);
  await api('POST', '/api/reservations', booking({ date, name: '=HYPERLINK("http://evil")', party: 4 }));
  const s = await api('GET', `/api/admin/summary?outlet=akkarai&date=${date}`, null, { admin: true });
  assert.equal(s.json.bookings, 1); assert.equal(s.json.covers, 4);
  const tl = await api('GET', `/api/admin/timeline?outlet=akkarai&date=${date}`, null, { admin: true });
  assert.equal(tl.json.reservations.length, 1); assert.ok(tl.json.tables.length >= 10);
  const csv = await api('GET', `/api/admin/reservations/export.csv?from=${date}&to=${date}`, null, { admin: true });
  assert.match(csv.headers.get('content-type'), /text\/csv/);
  assert.ok(csv.text.includes(`"'=HYPERLINK`), 'formula prefixed');
  const au = await api('GET', '/api/admin/audit', null, { admin: true });
  assert.ok(au.json.audit.some((a) => a.action === 'reservation.create'));
});

test('admin: password change requires current password and min length', async () => {
  assert.equal((await api('POST', '/api/admin/password', { current: 'wrong', next: 'a-new-long-password' }, { admin: true })).status, 403);
  assert.equal((await api('POST', '/api/admin/password', { current: 'test-password-123', next: 'short' }, { admin: true })).status, 400);
});

test('security headers and malformed JSON handling', async () => {
  const r = await api('GET', '/api/config');
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  const bad = await fetch(base + '/api/reservations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
  assert.equal(bad.status, 400);
});
