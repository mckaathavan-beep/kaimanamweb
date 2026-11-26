'use strict';
const crypto = require('node:crypto');
const { db, tx, audit } = require('./db');
const T = require('./time');

class HttpError extends Error {
  constructor(status, message, code) { super(message); this.status = status; this.code = code; }
}
const bad = (m, code) => new HttpError(400, m, code);

const ACTIVE = ['confirmed', 'seated'];            // statuses that occupy a table
const STATUSES = ['confirmed', 'seated', 'completed', 'no_show', 'cancelled'];
const OCCASIONS = ['', 'Birthday', 'Anniversary', 'Family gathering', 'Business meal', 'Date night', 'Celebration', 'Other'];

// ---------- outlets ---------------------------------------------------------
function hydrateOutlet(o) {
  if (!o) return null;
  return { ...o, hours: JSON.parse(o.hours_json), closed_days: JSON.parse(o.closed_days_json),
    online_booking: !!o.online_booking, active: !!o.active };
}
const getOutlet = (id) => hydrateOutlet(db.prepare('SELECT * FROM outlets WHERE id=?').get(id));
const listOutlets = (all = false) =>
  db.prepare(`SELECT * FROM outlets ${all ? '' : 'WHERE active=1'} ORDER BY rowid`).all().map(hydrateOutlet);

function requireOutlet(id, { publicOnly = false } = {}) {
  const o = getOutlet(id);
  if (!o || (publicOnly && !o.active)) throw new HttpError(404, 'Unknown outlet');
  return o;
}

// ---------- input normalisation --------------------------------------------
function normPhone(raw) {
  let d = String(raw || '').replace(/[^\d]/g, '');
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 10) {
    if (!/^[6-9]/.test(d)) throw bad('Please enter a valid Indian mobile number', 'phone');
    return '+91' + d;
  }
  if (d.length >= 11 && d.length <= 15 && String(raw).trim().startsWith('+')) return '+' + d;
  throw bad('Please enter a valid mobile number (10 digits)', 'phone');
}
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
function normEmail(raw) {
  const e = clean(raw, 120).toLowerCase();
  if (!e) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) throw bad('Please enter a valid email address', 'email');
  return e;
}

// ---------- availability ----------------------------------------------------
function dayClosedReason(outlet, date) {
  if (T.isDate(date) === false) return 'invalid';
  if (outlet.closed_days.includes(T.weekday(date))) return 'closed';
  const b = db.prepare('SELECT reason FROM blackouts WHERE date=? AND (outlet_id IS NULL OR outlet_id=?)').get(date, outlet.id);
  if (b) return b.reason || 'closed';
  return null;
}

function slotStarts(outlet) {
  const out = [];
  outlet.hours.forEach((sh, si) => {
    const open = T.toMin(sh.open); const close = T.toMin(sh.close === '24:00' ? '24:00' : sh.close);
    const last = close - outlet.last_seating_minutes;
    for (let m = open; m <= last; m += outlet.slot_minutes) out.push({ min: m, shift: si });
  });
  return out;
}

function loadDay(outletId, date, excludeId = null) {
  return db.prepare(`SELECT id, table_id, start_min, end_min FROM reservations
    WHERE outlet_id=? AND date=? AND status IN ('confirmed','seated') AND id IS NOT ?`).all(outletId, date, excludeId);
}

function freeTable(tables, dayRes, party, start, end, preferId = null) {
  const fits = tables.filter((t) => t.seats >= party)
    .sort((a, b) => a.seats - b.seats || a.label.localeCompare(b.label, undefined, { numeric: true }));
  const busy = (tid) => dayRes.some((r) => r.table_id === tid && r.start_min < end && start < r.end_min);
  if (preferId) {
    const t = fits.find((x) => x.id === preferId);
    return t && !busy(t.id) ? t : null;
  }
  return fits.find((t) => !busy(t.id)) || null;
}

/**
 * Availability for an outlet/date/party. `admin` skips lead-time and online-booking limits.
 */
function availability(outletId, date, party, { admin = false } = {}) {
  const outlet = requireOutlet(outletId, { publicOnly: !admin });
  if (!T.isDate(date)) throw bad('Invalid date');
  party = Number(party);
  if (!Number.isInteger(party) || party < 1) throw bad('Invalid party size');

  const now = T.nowLocal();
  const base = { outlet: outlet.id, date, party, slots: [], closed: null };
  if (!admin) {
    if (!outlet.online_booking) return { ...base, closed: 'Online booking is paused. Please call the outlet.' };
    if (party < outlet.min_party || party > outlet.max_party)
      return { ...base, closed: `Online booking is for ${outlet.min_party}–${outlet.max_party} guests. For larger groups please call us on ${outlet.phone}.` };
    if (date < now.date) return { ...base, closed: 'That date has passed.' };
    if (T.diffDays(now.date, date) > outlet.advance_days)
      return { ...base, closed: `Bookings open up to ${outlet.advance_days} days ahead.` };
  }
  const reason = dayClosedReason(outlet, date);
  if (reason) return { ...base, closed: reason === 'closed' ? 'The outlet is closed on this day.' : `Closed: ${reason}` };

  const tables = db.prepare('SELECT * FROM dining_tables WHERE outlet_id=? AND active=1').all(outlet.id);
  const dayRes = loadDay(outlet.id, date);
  const slots = slotStarts(outlet).map(({ min, shift }) => {
    const end = min + outlet.dining_minutes;
    let available = !!freeTable(tables, dayRes, party, min, end);
    let reasonCode = available ? null : 'full';
    if (!admin && date === now.date && min < now.min + outlet.lead_minutes) { available = false; reasonCode = 'past'; }
    return { time: T.toTime(min), shift, available, reason: reasonCode };
  });
  return { ...base, slots, shifts: outlet.hours };
}

// ---------- creating / updating --------------------------------------------
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newRef() {
  for (let i = 0; i < 20; i++) {
    let s = 'KM-';
    const b = crypto.randomBytes(6);
    for (let j = 0; j < 6; j++) s += REF_ALPHABET[b[j] % REF_ALPHABET.length];
    if (!db.prepare('SELECT 1 FROM reservations WHERE ref=?').get(s)) return s;
  }
  throw new Error('Could not generate reference');
}

function present(r, { withInternal = false } = {}) {
  if (!r) return null;
  const outlet = db.prepare('SELECT id,name,short,address,phone,whatsapp,map_url,cancel_cutoff_minutes FROM outlets WHERE id=?').get(r.outlet_id);
  const out = {
    id: r.id, ref: r.ref, outlet_id: r.outlet_id, outlet_name: outlet?.name, outlet_short: outlet?.short,
    outlet_address: outlet?.address, outlet_phone: outlet?.phone, outlet_map_url: outlet?.map_url,
    date: r.date, time: r.time, end_time: T.toTime(r.end_min % 1440), party: r.party,
    name: r.name, phone: r.phone, email: r.email, occasion: r.occasion, notes: r.notes,
    status: r.status, source: r.source, created_at: r.created_at, updated_at: r.updated_at,
  };
  if (withInternal) {
    out.table_id = r.table_id; out.internal_notes = r.internal_notes;
    out.table_label = r.table_id ? db.prepare('SELECT label FROM dining_tables WHERE id=?').get(r.table_id)?.label : null;
  }
  return out;
}

function validateBooking(input, { admin }) {
  const outlet = requireOutlet(input.outlet_id, { publicOnly: !admin });
  const date = input.date; const time = input.time; const party = Number(input.party);
  if (!T.isDate(date)) throw bad('Please choose a valid date', 'date');
  if (!T.isTime(time)) throw bad('Please choose a valid time', 'time');
  if (!Number.isInteger(party) || party < 1 || party > 60) throw bad('Please choose the number of guests', 'party');
  const name = clean(input.name, 80);
  if (name.length < 2) throw bad('Please enter your name', 'name');
  const phone = normPhone(input.phone);
  const email = normEmail(input.email);
  const occasion = OCCASIONS.includes(clean(input.occasion, 40)) ? clean(input.occasion, 40) : '';
  const notes = clean(input.notes, 500);
  return { outlet, date, time, party, name, phone, email, occasion, notes };
}

function createReservation(input, { admin = false, actor = null } = {}) {
  const v = validateBooking(input, { admin });
  const { outlet } = v;
  const start = T.toMin(v.time); const end = start + outlet.dining_minutes;
  const now = T.nowLocal();

  if (!admin) {
    if (!outlet.online_booking) throw new HttpError(409, 'Online booking is currently paused. Please call the outlet.');
    if (v.party < outlet.min_party || v.party > outlet.max_party)
      throw bad(`Online booking is for ${outlet.min_party}–${outlet.max_party} guests. Please call us for larger groups.`, 'party');
    if (v.date < now.date) throw bad('That date has passed', 'date');
    if (T.diffDays(now.date, v.date) > outlet.advance_days) throw bad(`Bookings open up to ${outlet.advance_days} days ahead`, 'date');
    if (v.date === now.date && start < now.min + outlet.lead_minutes)
      throw new HttpError(409, 'That time is too soon to book online. Please choose a later slot or call the outlet.', 'too_soon');
  }
  if (dayClosedReason(outlet, v.date)) throw new HttpError(409, 'The outlet is closed on that date.', 'closed');
  if (!slotStarts(outlet).some((s) => s.min === start)) throw bad('That time is outside serving hours', 'time');

  return tx(() => {
    const dup = db.prepare(`SELECT ref FROM reservations WHERE outlet_id=? AND date=? AND phone=? AND status IN ('confirmed','seated')
      AND start_min < ? AND ? < end_min`).get(outlet.id, v.date, v.phone, end, start);
    if (dup) throw new HttpError(409, `You already have a booking at this time (ref ${dup.ref}).`, 'duplicate');

    const tables = db.prepare('SELECT * FROM dining_tables WHERE outlet_id=? AND active=1').all(outlet.id);
    const prefer = admin && input.table_id ? Number(input.table_id) : null;
    if (prefer && !tables.some((t) => t.id === prefer)) throw bad('Unknown table', 'table');
    const table = freeTable(tables, loadDay(outlet.id, v.date), v.party, start, end, prefer);
    if (!table) throw new HttpError(409, prefer ? 'That table is not free at that time.' : 'Sorry, that slot has just been taken. Please pick another time.', 'unavailable');

    const source = admin ? (['phone', 'walkin', 'admin'].includes(input.source) ? input.source : 'admin') : 'web';
    const status = admin && input.status === 'seated' ? 'seated' : 'confirmed';
    const ref = newRef();
    const info = db.prepare(`INSERT INTO reservations
      (ref,outlet_id,table_id,date,time,start_min,end_min,party,name,phone,email,occasion,notes,internal_notes,status,source)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
      .run(ref, outlet.id, table.id, v.date, v.time, start, end, v.party, v.name, v.phone, v.email, v.occasion, v.notes,
        admin ? clean(input.internal_notes, 500) : '', status, source);
    audit(actor || 'guest', 'reservation.create', { ref, outlet: outlet.id, date: v.date, time: v.time, party: v.party, table: table.label, source });
    return present(db.prepare('SELECT * FROM reservations WHERE id=?').get(info.lastInsertRowid), { withInternal: admin });
  });
}

function updateReservation(id, patch, { actor }) {
  return tx(() => {
    const cur = db.prepare('SELECT * FROM reservations WHERE id=?').get(id);
    if (!cur) throw new HttpError(404, 'Reservation not found');
    const outlet = requireOutlet(cur.outlet_id, {});
    const next = { ...cur };

    if (patch.status !== undefined) {
      if (!STATUSES.includes(patch.status)) throw bad('Invalid status');
      next.status = patch.status;
    }
    if (patch.date !== undefined) { if (!T.isDate(patch.date)) throw bad('Invalid date'); next.date = patch.date; }
    if (patch.time !== undefined) { if (!T.isTime(patch.time)) throw bad('Invalid time'); next.time = patch.time; }
    if (patch.party !== undefined) {
      const p = Number(patch.party); if (!Number.isInteger(p) || p < 1 || p > 60) throw bad('Invalid party size'); next.party = p;
    }
    if (patch.name !== undefined) { next.name = clean(patch.name, 80); if (next.name.length < 2) throw bad('Name required'); }
    if (patch.phone !== undefined) next.phone = normPhone(patch.phone);
    if (patch.email !== undefined) next.email = normEmail(patch.email);
    if (patch.occasion !== undefined) next.occasion = OCCASIONS.includes(patch.occasion) ? patch.occasion : '';
    if (patch.notes !== undefined) next.notes = clean(patch.notes, 500);
    if (patch.internal_notes !== undefined) next.internal_notes = clean(patch.internal_notes, 500);
    if (patch.table_id !== undefined) next.table_id = patch.table_id ? Number(patch.table_id) : null;

    const moved = ['date', 'time', 'party', 'table_id'].some((k) => patch[k] !== undefined && String(patch[k]) !== String(cur[k]))
      || (cur.status !== next.status && ACTIVE.includes(next.status) && !ACTIVE.includes(cur.status));
    next.start_min = T.toMin(next.time); next.end_min = next.start_min + outlet.dining_minutes;

    if (ACTIVE.includes(next.status) && moved) {
      const tables = db.prepare('SELECT * FROM dining_tables WHERE outlet_id=? AND active=1').all(outlet.id);
      const explicit = patch.table_id ? Number(patch.table_id) : null;
      const t = freeTable(tables, loadDay(outlet.id, next.date, id), next.party, next.start_min, next.end_min, explicit);
      if (!t) throw new HttpError(409, explicit ? 'That table is not free at that time.' : 'No table is free for that date, time and party size.', 'unavailable');
      next.table_id = t.id;
    }
    db.prepare(`UPDATE reservations SET date=?,time=?,start_min=?,end_min=?,party=?,name=?,phone=?,email=?,occasion=?,notes=?,
      internal_notes=?,table_id=?,status=?,updated_at=datetime('now') WHERE id=?`)
      .run(next.date, next.time, next.start_min, next.end_min, next.party, next.name, next.phone, next.email, next.occasion,
        next.notes, next.internal_notes, next.table_id, next.status, id);
    audit(actor, 'reservation.update', { ref: cur.ref, changes: patch });
    return present(db.prepare('SELECT * FROM reservations WHERE id=?').get(id), { withInternal: true });
  });
}

// ---------- guest self-service ---------------------------------------------
function findForGuest(ref, phone) {
  const r = db.prepare('SELECT * FROM reservations WHERE ref=?').get(clean(ref, 20).toUpperCase());
  let p; try { p = normPhone(phone); } catch (_) { p = null; }
  // Same message for "not found" and "wrong phone" so refs cannot be probed.
  if (!r || !p || r.phone !== p) throw new HttpError(404, 'We could not find a booking with those details.');
  return r;
}
function guestLookup(ref, phone) {
  const r = findForGuest(ref, phone);
  const o = getOutlet(r.outlet_id);
  const out = present(r);
  out.can_cancel = r.status === 'confirmed' && minutesUntil(r) >= o.cancel_cutoff_minutes;
  out.cancel_cutoff_minutes = o.cancel_cutoff_minutes;
  return out;
}
function minutesUntil(r) {
  const now = T.nowLocal();
  return T.diffDays(now.date, r.date) * 1440 + r.start_min - now.min;
}
function guestCancel(ref, phone) {
  return tx(() => {
    const r = findForGuest(ref, phone);
    const o = getOutlet(r.outlet_id);
    if (r.status === 'cancelled') return present(r);
    if (r.status !== 'confirmed') throw new HttpError(409, 'This booking can no longer be cancelled online.');
    if (minutesUntil(r) < o.cancel_cutoff_minutes)
      throw new HttpError(409, `Online cancellation closes ${o.cancel_cutoff_minutes / 60} hours before the booking. Please call ${o.phone}.`);
    db.prepare("UPDATE reservations SET status='cancelled', updated_at=datetime('now') WHERE id=?").run(r.id);
    audit('guest', 'reservation.cancel', { ref: r.ref });
    return present(db.prepare('SELECT * FROM reservations WHERE id=?').get(r.id));
  });
}

module.exports = {
  HttpError, bad, ACTIVE, STATUSES, OCCASIONS,
  listOutlets, getOutlet, requireOutlet, hydrateOutlet,
  availability, createReservation, updateReservation, present,
  guestLookup, guestCancel, normPhone, clean,
};
