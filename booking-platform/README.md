# Kai Manam — Table Booking Platform

A complete reservation system for Kai Manam's two Chennai outlets (Gopalapuram and Akkarai / ECR), built from the details on the existing website: names, addresses, phone numbers, opening hours, brand colours, fonts and logo.

* **Public booking site** (`/`) — pick outlet, date and party size; see live availability; confirm instantly; get a reference number; add to calendar / share on WhatsApp; look up or cancel a booking.
* **Admin back office** (`/admin/`) — dashboard with floor timeline, seat / complete / no-show / cancel, phone and walk-in bookings, reschedule and change tables, search + CSV export, outlet rules, tables, closures, activity log.
* **Backend** — Node.js + Express, SQLite (no external database to run), 21 automated tests.

## Run it

Requires Node.js 22.13 or newer.

```bash
npm install
npm start          # http://localhost:3000   admin: http://localhost:3000/admin/
npm test
```

On the first run an admin account is created and its password is printed once in the terminal. To choose your own, set `ADMIN_USER` / `ADMIN_PASSWORD` before the first start (see `.env.example`). Change it afterwards in **Admin → Settings → Account**.

## Deploy

The app is one Node process plus one SQLite file, so it needs a host with a **persistent disk** (not a serverless platform such as Vercel Functions, where files do not persist).

* **Docker** (any VPS, Fly.io, Railway, Render, etc.): `docker build -t kaimanam-booking .` then run with a volume on `/data` and `-e ADMIN_PASSWORD=...`.
* **Plain VPS**: `npm ci --omit=dev`, run with `NODE_ENV=production` under systemd or pm2, behind Caddy / nginx for HTTPS.
* Set `TRUST_PROXY=true` when behind a proxy. Back up `data/bookings.db` regularly.

Link it from the main website: point the "Reserve" buttons to `/` (e.g. `https://book.yourdomain.com`), or add `?outlet=akkarai` to preselect an outlet.

## How availability works

* Each outlet has **tables** (label + seats). A booking occupies one table for the **dining duration** (default 90 min).
* A party is seated at the **smallest free table that fits**, so big tables stay free for big groups.
* A slot is offered only if some table fits the party and is free for the whole dining window. Bookings are written inside a locked transaction, so two guests cannot take the last table at the same moment (covered by a concurrency test).
* Rules per outlet (all editable): service periods incl. split lunch/dinner, closed weekdays, slot interval, last seating before close, minimum lead time, how far ahead guests can book, party size limits, online cancellation cut-off, pause online bookings. Dated closures (holidays, private events) can apply to one or all outlets.
* All times are Indian Standard Time regardless of server timezone.

## Things you must review before going live

1. **Floor plans are placeholders.** The seeded tables (Gopalapuram 13 tables, Akkarai 17) are sensible guesses, not the real layout. Edit them in **Admin → Settings → Tables**.
2. **Hours and phone numbers** come from the website, which itself notes they were taken from public listings. Confirm them with the restaurant.
3. **Guest notifications.** The system does not send SMS / email / WhatsApp automatically (that needs a paid provider account). Guests get an on-screen confirmation with reference, calendar file and WhatsApp share; staff get a one-click "WhatsApp guest" button with a pre-written confirmation message. Adding an SMS / WhatsApp Business API provider is the natural next step.
4. Set a strong `ADMIN_PASSWORD`, serve over HTTPS, and add a privacy notice if you collect emails.

## Security notes

Passwords are hashed with scrypt; admin sessions are HMAC-signed HttpOnly SameSite=Strict cookies; admin writes need a custom header (CSRF); public and sign-in endpoints are rate limited; guest lookups use reference + phone and give identical errors for "not found" and "wrong phone"; a honeypot field drops form-spam bots; CSV export neutralises spreadsheet formulas; strict CSP and security headers; all UI text is inserted with `textContent` (no HTML injection).

## Layout

```
src/server.js     HTTP API, auth, rate limiting
src/bookings.js   availability + booking rules (the core)
src/db.js         SQLite schema + first-run seed (outlets from the website)
src/time.js       IST date helpers
public/           guest booking site (index.html, assets/)
public/admin/     back office
test/api.test.js  end-to-end API tests
```
