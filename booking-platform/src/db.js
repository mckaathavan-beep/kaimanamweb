'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', 'data', 'bookings.db');
if (DB_PATH !== ':memory:') fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');

db.exec(`
CREATE TABLE IF NOT EXISTS outlets (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, short TEXT NOT NULL, address TEXT NOT NULL,
  phone TEXT NOT NULL, whatsapp TEXT, map_url TEXT, blurb TEXT,
  hours_json TEXT NOT NULL,                    -- [{"open":"11:00","close":"16:00"}, ...]
  closed_days_json TEXT NOT NULL DEFAULT '[]', -- weekday numbers, 0 = Sunday
  slot_minutes INTEGER NOT NULL DEFAULT 30,
  dining_minutes INTEGER NOT NULL DEFAULT 90,
  min_party INTEGER NOT NULL DEFAULT 1,
  max_party INTEGER NOT NULL DEFAULT 10,
  advance_days INTEGER NOT NULL DEFAULT 30,
  lead_minutes INTEGER NOT NULL DEFAULT 60,
  last_seating_minutes INTEGER NOT NULL DEFAULT 60, -- last booking this long before shift close
  cancel_cutoff_minutes INTEGER NOT NULL DEFAULT 120,
  online_booking INTEGER NOT NULL DEFAULT 1,
  active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS dining_tables (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  outlet_id TEXT NOT NULL REFERENCES outlets(id),
  label TEXT NOT NULL, seats INTEGER NOT NULL, area TEXT DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  UNIQUE (outlet_id, label)
);
CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ref TEXT NOT NULL UNIQUE,
  outlet_id TEXT NOT NULL REFERENCES outlets(id),
  table_id INTEGER REFERENCES dining_tables(id),
  date TEXT NOT NULL, time TEXT NOT NULL, start_min INTEGER NOT NULL, end_min INTEGER NOT NULL,
  party INTEGER NOT NULL,
  name TEXT NOT NULL, phone TEXT NOT NULL, email TEXT,
  occasion TEXT, notes TEXT, internal_notes TEXT,
  status TEXT NOT NULL DEFAULT 'confirmed', -- confirmed | seated | completed | no_show | cancelled
  source TEXT NOT NULL DEFAULT 'web',       -- web | phone | walkin | admin
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_res_day ON reservations(outlet_id, date);
CREATE INDEX IF NOT EXISTS idx_res_phone ON reservations(phone);
CREATE TABLE IF NOT EXISTS blackouts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  outlet_id TEXT REFERENCES outlets(id),    -- NULL = all outlets
  date TEXT NOT NULL, reason TEXT
);
CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE, pass_hash TEXT NOT NULL,
  name TEXT, role TEXT NOT NULL DEFAULT 'owner', active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL DEFAULT (datetime('now')),
  actor TEXT, action TEXT NOT NULL, detail TEXT
);
`);

/** Run fn inside an IMMEDIATE transaction (serialises writers; rolls back on throw). */
function tx(fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { try { db.exec('ROLLBACK'); } catch (_) { /* already rolled back */ } throw e; }
}

function audit(actor, action, detail) {
  db.prepare('INSERT INTO audit (actor, action, detail) VALUES (?,?,?)')
    .run(actor || 'system', action, typeof detail === 'string' ? detail : JSON.stringify(detail || {}));
}

// ---- password hashing (scrypt) ---------------------------------------------
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  const key = crypto.scryptSync(pw, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}
function verifyPassword(pw, stored) {
  try {
    const [, saltHex, keyHex] = stored.split('$');
    const key = crypto.scryptSync(pw, Buffer.from(saltHex, 'hex'), 64);
    return crypto.timingSafeEqual(key, Buffer.from(keyHex, 'hex'));
  } catch (_) { return false; }
}

// ---- seed data (only on first run) -----------------------------------------
function seed() {
  if (db.prepare('SELECT COUNT(*) c FROM outlets').get().c === 0) {
    const ins = db.prepare(`INSERT INTO outlets
      (id,name,short,address,phone,whatsapp,map_url,blurb,hours_json,max_party)
      VALUES (?,?,?,?,?,?,?,?,?,?)`);
    ins.run('gopalapuram', 'Kai Manam · Gopalapuram', 'Gopalapuram',
      'No. 15, Mohan Illam, Gopalapuram 1st Street, Gopalapuram, Chennai 600086',
      '+919150610191', '919150610191',
      'https://www.google.com/maps/search/?api=1&query=15%20Mohan%20Illam%20Gopalapuram%201st%20Street%20Chennai%20600086',
      'Our original home-style kitchen. Lunch and dinner service.',
      JSON.stringify([{ open: '11:00', close: '16:00' }, { open: '18:00', close: '24:00' }]), 10);
    ins.run('akkarai', 'Kai Manam · Akkarai (ECR)', 'Akkarai / ECR',
      'Door 23, SPR Food Court, Kalaignar Karunanidhi Salai, Akkarai, Chennai 600119',
      '+919841969723', '919841969723',
      'https://www.google.com/maps/search/?api=1&query=Door%2023%20SPR%20Food%20Court%20Akkarai%20Chennai%20600119',
      'Our East Coast Road dine-in outlet. Open all day.',
      JSON.stringify([{ open: '12:00', close: '24:00' }]), 12);

    const addT = db.prepare('INSERT INTO dining_tables (outlet_id,label,seats,area) VALUES (?,?,?,?)');
    // Floor plans below are placeholders: edit them in Admin -> Settings to match the real rooms.
    const plan = {
      gopalapuram: { prefix: 'G', groups: [[4, 2], [6, 4], [2, 6], [1, 10]] },
      akkarai: { prefix: 'A', groups: [[5, 2], [8, 4], [3, 6], [1, 12]] },
    };
    for (const [outlet, { prefix, groups }] of Object.entries(plan)) {
      let n = 1;
      for (const [count, seats] of groups) for (let i = 0; i < count; i++) addT.run(outlet, `${prefix}${n++}`, seats, '');
    }
    audit('system', 'seed', 'Initial outlets and tables created');
  }

  if (db.prepare('SELECT COUNT(*) c FROM admins').get().c === 0) {
    const username = process.env.ADMIN_USER || 'admin';
    let password = process.env.ADMIN_PASSWORD;
    let generated = false;
    if (!password) { password = crypto.randomBytes(9).toString('base64url'); generated = true; }
    db.prepare('INSERT INTO admins (username,pass_hash,name,role) VALUES (?,?,?,?)')
      .run(username, hashPassword(password), 'Owner', 'owner');
    audit('system', 'seed', `Admin user "${username}" created`);
    if (generated) {
      console.log('\n==============================================================');
      console.log(' First run: admin account created');
      console.log(`   username: ${username}`);
      console.log(`   password: ${password}`);
      console.log(' Change it under Admin -> Settings -> Account. Shown only once.');
      console.log('==============================================================\n');
    }
  }
  if (!db.prepare("SELECT 1 FROM settings WHERE key='session_secret'").get()) {
    db.prepare("INSERT INTO settings VALUES ('session_secret', ?)").run(crypto.randomBytes(32).toString('hex'));
  }
}
seed();

const getSecret = () => process.env.SESSION_SECRET
  || db.prepare("SELECT value FROM settings WHERE key='session_secret'").get().value;

module.exports = { db, tx, audit, hashPassword, verifyPassword, getSecret };
