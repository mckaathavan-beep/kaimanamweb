(() => {
  'use strict';
  // ---------- helpers ----------
  const $ = (s, r = document) => r.querySelector(s);
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'text') el.textContent = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
    return el;
  }
  const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  async function api(method, url, body) {
    let r;
    try {
      r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    } catch (_) { throw new Error('Network problem. Please check your connection and try again.'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'Something went wrong'); e.code = j.code; e.status = r.status; throw e; }
    return j;
  }
  const t12 = (t) => { const [H, M] = t.split(':').map(Number); const h12 = ((H + 11) % 12) + 1; return `${h12}:${String(M).padStart(2, '0')} ${H >= 12 && H < 24 ? 'PM' : 'AM'}`; };
  const fmtDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const shortDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
  const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const dayName = (d) => new Date(d + 'T00:00:00Z').getUTCDay();
  const prettyPhone = (p) => p.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2');
  let toastT;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); }
  const store = { get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* ignore */ } } };

  // ---------- state ----------
  const S = { cfg: null, outlet: null, date: null, party: 2, time: null, avail: null, loading: false, form: {}, step: 1, seq: 0 };
  const outletById = (id) => S.cfg.outlets.find((o) => o.id === id);
  const shiftLabel = (sh, count) => count === 1 ? 'Open all day' : (parseInt(sh.open) < 15 ? 'Lunch' : 'Dinner');

  function renderSteps() {
    const items = $('#steps').children;
    [...items].forEach((li, i) => { li.className = i + 1 < S.step ? 'done' : i + 1 === S.step ? 'on' : ''; });
  }

  // ---------- step 1: find a table ----------
  async function loadAvail() {
    const seq = ++S.seq; S.loading = true; S.avail = null; S.time = null; renderStep1Slots();
    try {
      const a = await api('GET', `/api/availability?outlet=${encodeURIComponent(S.outlet)}&date=${S.date}&party=${S.party}`);
      if (seq !== S.seq) return; S.avail = a;
    } catch (e) { if (seq !== S.seq) return; S.avail = { slots: [], closed: e.message }; }
    S.loading = false; renderStep1Slots();
  }

  function renderStep1() {
    S.step = 1; renderSteps();
    const o = outletById(S.outlet);
    const today = S.cfg.today; const max = addDays(today, o.advance_days);
    const body = clear($('#stepBody'));

    const outletField = h('fieldset', { class: 'field' }, h('legend', { class: 'lbl' }, 'Outlet'),
      h('div', { class: 'outlets' }, S.cfg.outlets.map((x) => h('label', { class: 'opt' },
        h('input', { type: 'radio', name: 'outlet', value: x.id, checked: x.id === S.outlet, onchange: () => { S.outlet = x.id; S.party = Math.min(Math.max(S.party, x.min_party), x.max_party); renderStep1(); loadAvail(); } }),
        h('span', {}, h('b', {}, x.short), h('small', {}, x.hours.map((s) => `${t12(s.open)}–${s.close === '24:00' ? '12 AM' : t12(s.close)}`).join(' · ')))))));

    const dateInput = h('input', { type: 'date', id: 'fDate', value: S.date, min: today, max, onchange: (e) => { if (e.target.value) { S.date = e.target.value; renderChips(); loadAvail(); } } });
    const chipsBox = h('div', { class: 'chips', role: 'group', 'aria-label': 'Quick dates' });
    function renderChips() {
      clear(chipsBox);
      const sat = (() => { let d = today; for (let i = 0; i < 7; i++) { if (dayName(d) === 6 && d !== today) return d; d = addDays(d, 1); } return null; })();
      [['Today', today], ['Tomorrow', addDays(today, 1)], sat && ['This Sat', sat]].filter(Boolean).forEach(([l, d]) => {
        chipsBox.append(h('button', { type: 'button', class: 'chip', 'aria-pressed': S.date === d ? 'true' : 'false', onclick: () => { S.date = d; dateInput.value = d; renderChips(); loadAvail(); } }, l));
      });
    }
    renderChips();

    const out = h('output', { id: 'partyOut', 'aria-live': 'polite' }, `${S.party} guest${S.party > 1 ? 's' : ''}`);
    const minus = h('button', { type: 'button', 'aria-label': 'Fewer guests', onclick: () => setParty(S.party - 1) }, '−');
    const plus = h('button', { type: 'button', 'aria-label': 'More guests', onclick: () => setParty(S.party + 1) }, '+');
    function setParty(n) {
      n = Math.min(Math.max(n, o.min_party), o.max_party); if (n === S.party) return; S.party = n;
      out.textContent = `${n} guest${n > 1 ? 's' : ''}`; minus.disabled = n <= o.min_party; plus.disabled = n >= o.max_party; loadAvail();
    }
    minus.disabled = S.party <= o.min_party; plus.disabled = S.party >= o.max_party;

    body.append(
      outletField,
      h('div', { class: 'row' },
        h('div', { class: 'field' }, h('label', { for: 'fDate' }, 'Date'), dateInput, chipsBox),
        h('div', { class: 'field' }, h('label', {}, 'Guests'), h('div', { class: 'stepper' }, minus, out, plus),
          h('span', { class: 'hint' }, `Online booking: ${o.min_party}–${o.max_party} guests. Larger group? Call ${prettyPhone(o.phone)}.`))),
      h('div', { class: 'field' }, h('label', {}, 'Available times'), h('div', { id: 'slotsBox' })),
      h('div', { class: 'actions' }, h('button', { class: 'btn btn-primary', id: 'toStep2', type: 'button', disabled: true, onclick: renderStep2 }, 'Continue →')));
    renderStep1Slots();
  }

  function renderStep1Slots() {
    const box = $('#slotsBox'); if (!box) return; clear(box);
    const btn = $('#toStep2'); if (btn) btn.disabled = !S.time;
    if (S.loading || !S.avail) { box.append(h('div', { class: 'slots' }, Array.from({ length: 8 }, () => h('div', { class: 'skeleton' })))); return; }
    const a = S.avail;
    if (a.closed) { box.append(h('div', { class: 'notice info' }, a.closed, ' ', h('a', { href: `tel:${outletById(S.outlet).phone}` }, 'Call the outlet'))); return; }
    const free = a.slots.filter((s) => s.available).length;
    if (!a.slots.length || free === 0) {
      box.append(h('div', { class: 'notice info' }, 'No tables are free for this date and party size. Try another day, or call us — we may be able to help.'));
      if (!a.slots.length) return;
    }
    a.shifts.forEach((sh, i) => {
      const slots = a.slots.filter((s) => s.shift === i); if (!slots.length) return;
      box.append(h('div', { class: 'shiftlbl' }, shiftLabel(sh, a.shifts.length)),
        h('div', { class: 'slots' }, slots.map((s) => h('button', {
          type: 'button', class: 'slot', disabled: !s.available, 'aria-pressed': S.time === s.time ? 'true' : 'false',
          'aria-label': `${t12(s.time)}${s.available ? '' : ', unavailable'}`,
          onclick: () => { S.time = s.time; renderStep1Slots(); },
        }, t12(s.time)))));
    });
  }

  // ---------- step 2: details ----------
  function renderStep2() {
    S.step = 2; renderSteps();
    const o = outletById(S.outlet); const f = S.form;
    if (!f.name) { f.name = store.get('km_name') || ''; f.phone = store.get('km_phone') || ''; }
    const body = clear($('#stepBody'));
    const errBox = h('div', { id: 'formErr', role: 'alert' });
    const inp = (id, label, props, hint) => h('div', { class: 'field' }, h('label', { for: id }, label), h('input', { id, ...props }), hint && h('span', { class: 'hint' }, hint), h('span', { class: 'err', id: id + 'E' }));
    const form = h('form', { novalidate: true },
      h('div', { class: 'summary' }, h('b', {}, `${o.short} · ${t12(S.time)}`), h('span', {}, `${fmtDate(S.date)} · ${S.party} guest${S.party > 1 ? 's' : ''}`),
        h('a', { href: '#', onclick: (e) => { e.preventDefault(); renderStep1(); loadAvail(); } }, 'Change')),
      inp('fName', 'Full name', { type: 'text', autocomplete: 'name', required: true, maxlength: 80, value: f.name || '' }),
      h('div', { class: 'row' },
        inp('fPhone', 'Mobile number', { type: 'tel', inputmode: 'tel', autocomplete: 'tel', required: true, placeholder: '98765 43210', value: f.phone || '' }, 'We use this to find your booking.'),
        inp('fEmail', 'Email (optional)', { type: 'email', autocomplete: 'email', maxlength: 120, value: f.email || '' })),
      h('div', { class: 'row' },
        h('div', { class: 'field' }, h('label', { for: 'fOcc' }, 'Occasion (optional)'),
          h('select', { id: 'fOcc' }, h('option', { value: '' }, 'None'), S.cfg.occasions.map((x) => h('option', { value: x, selected: f.occasion === x }, x)))),
        h('div', { class: 'field' })),
      h('div', { class: 'field' }, h('label', { for: 'fNotes' }, 'Special requests (optional)'),
        h('textarea', { id: 'fNotes', maxlength: 500, placeholder: 'High chair, birthday cake, allergies, seating preference…' }, f.notes || '')),
      h('div', { class: 'hp', 'aria-hidden': 'true' }, h('label', {}, 'Website', h('input', { type: 'text', id: 'fWeb', tabindex: '-1', autocomplete: 'off' }))),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', id: 'fOk', required: true }),
        h('span', {}, `I understand the table is held for 15 minutes after ${t12(S.time)} and I can cancel online up to ${o.cancel_cutoff_minutes / 60} hours before.`)),
      errBox,
      h('div', { class: 'actions' },
        h('button', { class: 'btn', type: 'button', onclick: () => { saveForm(); renderStep1(); loadAvail(); } }, '← Back'),
        h('button', { class: 'btn btn-primary', type: 'submit', id: 'submitBtn' }, 'Confirm reservation')));
    body.append(form);
    $('#fName').focus({ preventScroll: true });

    function saveForm() { Object.assign(S.form, { name: $('#fName').value, phone: $('#fPhone').value, email: $('#fEmail').value, occasion: $('#fOcc').value, notes: $('#fNotes').value }); }
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); saveForm(); clear(errBox);
      const bad = (id, msg) => { $('#' + id).setAttribute('aria-invalid', 'true'); $('#' + id + 'E').textContent = msg; return false; };
      ['fName', 'fPhone', 'fEmail'].forEach((id) => { $('#' + id).removeAttribute('aria-invalid'); $('#' + id + 'E').textContent = ''; });
      let ok = true;
      if (S.form.name.trim().length < 2) ok = bad('fName', 'Please enter your name');
      if (!/^(\+?91[\s-]?)?0?[6-9]\d{4}[\s-]?\d{5}$/.test(S.form.phone.trim())) ok = bad('fPhone', 'Enter a valid 10-digit mobile number');
      if (S.form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(S.form.email.trim())) ok = bad('fEmail', 'Enter a valid email address');
      if (!$('#fOk').checked) { errBox.append(h('div', { class: 'notice error' }, 'Please tick the box to confirm.')); ok = false; }
      if (!ok) { form.querySelector('[aria-invalid=true]')?.focus(); return; }
      const btn = $('#submitBtn'); btn.disabled = true; clear(btn).append(h('span', { class: 'spinner' }), ' Confirming…');
      try {
        const { reservation } = await api('POST', '/api/reservations', {
          outlet_id: S.outlet, date: S.date, time: S.time, party: S.party, name: S.form.name, phone: S.form.phone, email: S.form.email,
          occasion: S.form.occasion, notes: S.form.notes, website: $('#fWeb').value,
        });
        if (!reservation) throw new Error('Something went wrong. Please try again.');
        store.set('km_name', S.form.name); store.set('km_phone', S.form.phone); store.set('km_ref', reservation.ref);
        renderStep3(reservation);
      } catch (err) {
        btn.disabled = false; clear(btn).append('Confirm reservation');
        errBox.append(h('div', { class: 'notice error' }, err.message));
        if (['unavailable', 'too_soon', 'closed'].includes(err.code)) {
          errBox.append(h('button', { type: 'button', class: 'btn btn-sm', onclick: () => { renderStep1(); loadAvail(); } }, 'Choose another time'));
        }
      }
    });
  }

  // ---------- step 3: confirmation ----------
  function icsFor(r) {
    const [Y, M, D] = r.date.split('-').map(Number); const [hh, mm] = r.time.split(':').map(Number);
    const [eh, em] = r.end_time.split(':').map(Number);
    // IST is a fixed UTC+5:30 (no DST), so convert to UTC explicitly.
    const utc = (H, Mi) => { const d = new Date(Date.UTC(Y, M - 1, D, H, Mi) - 330 * 60000); return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
    const esc = (s) => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kai Manam//Reservations//EN', 'BEGIN:VEVENT', `UID:${r.ref}@kaimanam`,
      `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`, `DTSTART:${utc(hh, mm)}`, `DTEND:${utc(eh < hh ? eh + 24 : eh, em)}`,
      `SUMMARY:${esc('Dinner at ' + r.outlet_name)}`, `LOCATION:${esc(r.outlet_address)}`,
      `DESCRIPTION:${esc(`Table for ${r.party}. Booking ref ${r.ref}. Call ${r.outlet_phone}`)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  }
  function renderStep3(r) {
    S.step = 3; renderSteps();
    const o = outletById(r.outlet_id);
    const body = clear($('#stepBody'));
    const wa = `https://wa.me/${o.whatsapp}?text=${encodeURIComponent(`Hello Kai Manam ${o.short}, my table booking ${r.ref} is for ${r.party} on ${shortDate(r.date)} at ${t12(r.time)}.`)}`;
    const dl = () => {
      const url = URL.createObjectURL(new Blob([icsFor(r)], { type: 'text/calendar' }));
      const a = h('a', { href: url, download: `kaimanam-${r.ref}.ics` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    body.append(h('div', { class: 'confirmed' },
      h('div', { class: 'tick', 'aria-hidden': 'true' }, '✓'), h('h3', {}, `You're booked, ${r.name.split(' ')[0]}!`),
      h('p', { class: 'hint', style: 'margin:6px 0 0' }, 'Your booking reference'), h('div', { class: 'refcode', tabindex: '-1', id: 'refcode' }, r.ref),
      h('dl', { class: 'ticket' },
        [['Outlet', r.outlet_short], ['Date', shortDate(r.date)], ['Time', `${t12(r.time)} – ${t12(r.end_time)}`], ['Guests', String(r.party)], ['Name', r.name], ['Mobile', prettyPhone(r.phone)]]
          .map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
      h('p', { class: 'hint' }, 'Save your reference. You will need it, plus your mobile number, to view or cancel the booking. Table held for 15 minutes after your time.'),
      h('div', { class: 'actions' },
        h('button', { class: 'btn btn-dark btn-sm', type: 'button', onclick: dl }, '＋ Add to calendar'),
        h('a', { class: 'btn btn-wa btn-sm', href: wa, target: '_blank', rel: 'noopener' }, 'Share on WhatsApp'),
        h('a', { class: 'btn btn-sm', href: o.map_url, target: '_blank', rel: 'noopener' }, 'Directions ↗'),
        h('a', { class: 'btn btn-sm', href: `tel:${o.phone}` }, 'Call outlet')),
      h('div', { class: 'actions', style: 'margin-top:16px' }, h('button', { class: 'btn btn-sm', type: 'button', onclick: () => { S.time = null; S.form = {}; renderStep1(); loadAvail(); } }, 'Make another booking'))));
    $('#refcode').focus({ preventScroll: true });
    $('#bookingCard').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  // ---------- outlets section ----------
  function renderOutlets() {
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const box = clear($('#outletCards'));
    S.cfg.outlets.forEach((o) => {
      const open = [0, 1, 2, 3, 4, 5, 6].filter((d) => !o.closed_days.includes(d));
      box.append(h('article', { class: 'outlet' }, h('span', { class: 'eyebrow' }, o.short), h('h3', { style: 'margin-top:10px' }, o.name.replace('Kai Manam · ', '')),
        h('p', {}, o.blurb), h('p', {}, o.address),
        h('ul', { class: 'hours' }, o.hours.map((s) => h('li', {}, h('b', {}, o.hours.length === 1 ? 'Daily' : parseInt(s.open) < 15 ? 'Lunch' : 'Dinner'), `${t12(s.open)} – ${s.close === '24:00' ? '12:00 AM' : t12(s.close)}`)),
          o.closed_days.length ? h('li', {}, h('b', {}, 'Closed'), o.closed_days.map((d) => dayNames[d]).join(', ')) : null),
        open.length ? null : null,
        h('div', { class: 'actions' },
          h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => { S.outlet = o.id; S.party = Math.min(Math.max(S.party, o.min_party), o.max_party); renderStep1(); loadAvail(); $('#book').scrollIntoView({ behavior: 'smooth' }); } }, 'Reserve here'),
          h('a', { class: 'btn btn-sm', href: `tel:${o.phone}` }, `☎ ${prettyPhone(o.phone)}`),
          h('a', { class: 'btn btn-sm', href: o.map_url, target: '_blank', rel: 'noopener' }, 'Directions ↗'))));
    });
    const g = S.cfg.outlets[0]; const a = S.cfg.outlets[1];
    if (g) { $('#f1').href = `tel:${g.phone}`; $('#f1').textContent = prettyPhone(g.phone); $('#waFloat').href = `https://wa.me/${g.whatsapp}`; }
    if (a) { $('#f2').href = `tel:${a.phone}`; $('#f2').textContent = prettyPhone(a.phone); }
  }

  // ---------- manage booking ----------
  function bindManage() {
    const ref = $('#mRef'); const ph = $('#mPhone');
    ref.value = store.get('km_ref') || ''; ph.value = store.get('km_phone') || '';
    ref.addEventListener('input', () => { ref.value = ref.value.toUpperCase(); });
    $('#lookupForm').addEventListener('submit', async (e) => {
      e.preventDefault(); const msg = clear($('#manageMsg')); clear($('#manageResult'));
      if (!ref.value.trim() || !ph.value.trim()) { msg.append(h('div', { class: 'notice error' }, 'Enter your reference and mobile number.')); return; }
      try { const { reservation } = await api('POST', '/api/reservations/lookup', { ref: ref.value, phone: ph.value }); showManaged(reservation); }
      catch (err) { msg.append(h('div', { class: 'notice error', role: 'alert' }, err.message)); }
    });
  }
  function showManaged(r) {
    const out = clear($('#manageResult')); clear($('#manageMsg'));
    const statusText = { confirmed: 'Confirmed', seated: 'Seated', completed: 'Completed', no_show: 'Missed', cancelled: 'Cancelled' }[r.status];
    out.append(h('div', { style: 'margin-top:22px' },
      h('div', { class: `notice ${r.status === 'confirmed' ? 'ok' : 'info'}` }, `Status: ${statusText}`),
      h('dl', { class: 'ticket' }, [['Reference', r.ref], ['Outlet', r.outlet_short], ['Date', shortDate(r.date)], ['Time', t12(r.time)], ['Guests', String(r.party)], ['Name', r.name]]
        .map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
      r.can_cancel
        ? h('button', { class: 'btn btn-sm', style: 'color:var(--err);border-color:var(--err)', type: 'button', onclick: async (ev) => {
            if (!confirm(`Cancel your booking ${r.ref}?`)) return;
            ev.target.disabled = true;
            try { const { reservation } = await api('POST', '/api/reservations/cancel', { ref: r.ref, phone: $('#mPhone').value }); toast('Booking cancelled'); showManaged({ ...reservation, can_cancel: false }); }
            catch (err) { ev.target.disabled = false; $('#manageMsg').append(h('div', { class: 'notice error' }, err.message)); }
          } }, 'Cancel this booking')
        : r.status === 'confirmed' ? h('p', { class: 'hint' }, `Online cancellation closes ${r.cancel_cutoff_minutes / 60} hours before your booking. To change it, call ${prettyPhone(r.outlet_phone)}.`) : null));
  }

  // ---------- init ----------
  async function init() {
    $('#yr').textContent = new Date().getFullYear();
    const mb = $('#menuBtn'); mb.addEventListener('click', () => { const o = $('#navlinks').classList.toggle('open'); mb.setAttribute('aria-expanded', o); });
    $('#navlinks').addEventListener('click', (e) => { if (e.target.closest('a')) { $('#navlinks').classList.remove('open'); mb.setAttribute('aria-expanded', 'false'); } });
    try {
      S.cfg = await api('GET', '/api/config');
    } catch (e) { clear($('#stepBody')).append(h('div', { class: 'notice error' }, 'Booking is temporarily unavailable. Please call the outlet to reserve.')); return; }
    const live = S.cfg.outlets.filter((o) => o.online_booking);
    if (!live.length) { clear($('#stepBody')).append(h('div', { class: 'notice info' }, 'Online booking is paused right now. Please call an outlet to reserve a table.')); renderOutlets(); bindManage(); return; }
    const pre = new URLSearchParams(location.search).get('outlet');
    S.outlet = (live.find((o) => o.id === pre) || live[0]).id; S.date = S.cfg.today;
    renderOutlets(); renderStep1(); loadAvail(); bindManage();
  }
  init();
})();
