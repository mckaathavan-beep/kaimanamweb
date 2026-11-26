(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === false || v == null) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const k of kids.flat()) if (k != null && k !== false) el.append(k.nodeType ? k : document.createTextNode(k));
    return el;
  }
  const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };
  let toastT; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600); };
  async function api(method, url, body) {
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'km-admin' }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 401 && !url.endsWith('/login')) { showLogin(); throw new Error('Session expired'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || 'Request failed'); e.status = r.status; throw e; }
    return j;
  }
  const t12 = (t) => { const [H, M] = t.split(':').map(Number); return `${((H + 11) % 12) + 1}:${String(M).padStart(2, '0')} ${H >= 12 ? 'PM' : 'AM'}`; };
  const tm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const toMin = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
  const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const longDate = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  const pretty = (p) => (p || '').replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2');
  const STATUS = { confirmed: 'Confirmed', seated: 'Seated', completed: 'Completed', no_show: 'No-show', cancelled: 'Cancelled' };
  const pill = (s) => h('span', { class: `pill ${s}` }, STATUS[s] || s);

  const S = { me: null, today: null, nowMin: 0, outlets: [], outlet: null, date: null, tab: 'today', timer: null };
  const outletOf = (id) => S.outlets.find((o) => o.id === id);

  // ---------- login ----------
  function showLogin() {
    clearInterval(S.timer);
    const err = h('div', { class: 'err', role: 'alert' });
    const form = h('form', { onsubmit: async (e) => {
      e.preventDefault(); clear(err);
      try { const j = await api('POST', '/api/admin/login', { username: $('#u').value, password: $('#p').value }); S.me = j.admin; boot(); }
      catch (x) { err.textContent = x.message; }
    } },
    h('img', { src: '/assets/logo.png', alt: '' }), h('h1', {}, 'Kai Manam'), h('p', {}, 'Reservations back office'),
    h('div', { class: 'field' }, h('label', { for: 'u' }, 'Username'), h('input', { id: 'u', autocomplete: 'username', required: true, autofocus: true })),
    h('div', { class: 'field' }, h('label', { for: 'p' }, 'Password'), h('input', { id: 'p', type: 'password', autocomplete: 'current-password', required: true })),
    err, h('button', { class: 'btn primary', style: 'width:100%;min-height:44px', type: 'submit' }, 'Sign in'));
    clear($('#app')).append(h('div', { class: 'login' }, form));
  }

  // ---------- shell ----------
  async function boot() {
    try {
      const me = await api('GET', '/api/admin/me'); S.me = me.admin; S.today = me.today; S.nowMin = me.now_min;
      S.outlets = (await api('GET', '/api/admin/outlets')).outlets;
    } catch (_) { return showLogin(); }
    if (!S.outlet || !outletOf(S.outlet)) S.outlet = S.outlets[0].id;
    if (!S.date) S.date = S.today;
    renderShell();
    clearInterval(S.timer); S.timer = setInterval(() => { if (document.visibilityState === 'visible' && S.tab === 'today' && !document.querySelector('dialog[open]')) renderTab(); }, 45000);
  }
  function renderShell() {
    const nav = [['today', '▦', 'Today'], ['reservations', '☰', 'Reservations'], ['settings', '⚙', 'Settings']];
    const aside = h('aside', {}, h('div', { class: 'brand' }, h('img', { src: '/assets/logo.png', alt: '' }), h('div', {}, h('strong', {}, 'Kai Manam'), h('span', {}, 'Reservations'))),
      h('nav', {}, nav.map(([k, i, l]) => h('button', { 'aria-current': S.tab === k ? 'page' : false, onclick: () => { S.tab = k; renderShell(); } }, h('span', { 'aria-hidden': 'true' }, i), l))),
      h('div', { class: 'me' }, `${S.me.name || S.me.username}`, h('br'), h('button', { onclick: async () => { await api('POST', '/api/admin/logout').catch(() => {}); S.me = null; showLogin(); } }, 'Sign out')));
    clear($('#app')).append(h('div', { class: 'shell' }, aside, h('main', { id: 'main' })));
    renderTab();
  }
  const renderTab = () => ({ today: renderToday, reservations: renderReservations, settings: renderSettings })[S.tab]();
  const outletSelect = (onchange) => h('select', { 'aria-label': 'Outlet', onchange: (e) => { S.outlet = e.target.value; onchange(); } },
    S.outlets.map((o) => h('option', { value: o.id, selected: o.id === S.outlet }, o.short)));

  // ---------- today ----------
  async function renderToday() {
    const main = clear($('#main'));
    const dateIn = h('input', { type: 'date', value: S.date, 'aria-label': 'Date', onchange: (e) => { if (e.target.value) { S.date = e.target.value; renderToday(); } } });
    main.append(h('div', { class: 'bar' }, h('h2', {}, S.date === S.today ? 'Today' : longDate(S.date)),
      outletSelect(renderToday),
      h('div', { class: 'datenav' }, h('button', { class: 'btn', 'aria-label': 'Previous day', onclick: () => { S.date = addDays(S.date, -1); renderToday(); } }, '‹'),
        dateIn, h('button', { class: 'btn', 'aria-label': 'Next day', onclick: () => { S.date = addDays(S.date, 1); renderToday(); } }, '›'),
        h('button', { class: 'btn', onclick: () => { S.date = S.today; renderToday(); } }, 'Today')),
      h('button', { class: 'btn primary', onclick: () => bookingDialog() }, '＋ New booking')));
    const tiles = h('div', { class: 'tiles' }); const tlPanel = h('div', { class: 'panel' }); const listPanel = h('div', { class: 'panel' });
    main.append(tiles, tlPanel, listPanel);
    try {
      const [sum, tl, rs] = await Promise.all([
        api('GET', `/api/admin/summary?outlet=${S.outlet}&date=${S.date}`), api('GET', `/api/admin/timeline?outlet=${S.outlet}&date=${S.date}`),
        api('GET', `/api/admin/reservations?outlet=${S.outlet}&from=${S.date}&to=${S.date}`)]);
      const tile = (l, v, s) => h('div', { class: 'tile' }, h('small', {}, l), h('b', {}, String(v)), s && h('span', {}, s));
      tiles.append(tile('Bookings', sum.bookings, `${sum.confirmed} upcoming`), tile('Covers', sum.covers, `${sum.seats} seats in house`), tile('Seated now', sum.seated),
        tile('Completed', sum.completed), tile('Cancelled', sum.cancelled), tile('No-shows', sum.no_show));
      tlPanel.append(h('h3', {}, 'Floor timeline'), timeline(tl), h('div', { class: 'legend' }, ...['confirmed', 'seated', 'completed'].map((s) => h('span', {}, h('i', { style: `background:var(--c-${s})` }), STATUS[s])), h('span', {}, 'Click a block to open the booking')));
      listPanel.append(h('h3', {}, `Bookings · ${longDate(S.date)}`), resTable(rs.reservations, { compact: true }));
    } catch (e) { main.append(h('div', { class: 'err' }, e.message)); }
  }
  function timeline(tl) {
    if (!tl.hours.length) return h('div', { class: 'empty' }, 'No service hours set.');
    const step = 30; const start = Math.floor(toMin(tl.hours[0].open) / 60) * 60; const end = toMin(tl.hours[tl.hours.length - 1].close);
    const cols = Math.ceil((end - start) / step);
    const grid = h('div', { class: 'tl-grid', style: `grid-template-columns:96px repeat(${cols},minmax(34px,1fr))` });
    grid.append(h('div', {}));
    for (let c = 0; c < cols; c++) grid.append(h('div', { class: 'tl-h' }, c % 2 === 0 ? t12(tm(start + c * step)).replace(':00', '') : ''));
    const open = (min) => tl.hours.some((s) => min >= toMin(s.open) && min < toMin(s.close));
    tl.tables.forEach((t, r) => {
      grid.append(h('div', { class: 'tl-lbl', style: `grid-row:${r + 2}` }, t.label, h('small', {}, `${t.seats} seats`)));
      for (let c = 0; c < cols; c++) grid.append(h('div', { class: `tl-cell${open(start + c * step) ? '' : ' gap'}`, style: `grid-row:${r + 2};grid-column:${c + 2}` }));
      tl.reservations.filter((x) => x.table_id === t.id).forEach((x) => {
        const c1 = Math.max(0, Math.floor((x.start_min - start) / step)); const c2 = Math.min(cols, Math.ceil((x.end_min - start) / step));
        grid.append(h('button', { class: `bk ${x.status}`, style: `grid-row:${r + 2};grid-column:${c1 + 2}/${c2 + 2}`, title: `${x.name} · ${x.party} · ${t12(x.time)} (${x.ref})`, onclick: () => openRes(x.id) }, `${x.name} · ${x.party}`));
      });
    });
    if (S.date === S.today && S.nowMin >= start && S.nowMin < end) {
      grid.append(h('div', { class: 'now', style: `left:calc(96px + (100% - 96px) * ${(S.nowMin - start) / (cols * step)})`, 'aria-hidden': 'true', title: 'Now' }));
    }
    return h('div', { class: 'tl' }, grid);
  }

  // ---------- reservations table ----------
  function waLink(r) {
    const o = outletOf(r.outlet_id); const n = r.phone.replace(/\D/g, '');
    const msg = `Hello ${r.name.split(' ')[0]}, this is Kai Manam ${o.short}. Your table for ${r.party} on ${longDate(r.date)} at ${t12(r.time)} is confirmed (ref ${r.ref}). See you soon!`;
    return `https://wa.me/${n}?text=${encodeURIComponent(msg)}`;
  }
  function resTable(rows, { compact = false } = {}) {
    if (!rows.length) return h('div', { class: 'empty' }, 'No bookings found.');
    return h('div', { class: 'tw' }, h('table', { class: 'list' },
      h('thead', {}, h('tr', {}, ...[...(compact ? [] : ['Date']), 'Time', 'Guest', 'Party', 'Table', 'Status', 'Source', ''].map((x) => h('th', {}, x)))),
      h('tbody', {}, rows.map((r) => h('tr', { class: 'click', onclick: () => openRes(r.id, rows) },
        compact ? null : h('td', {}, longDate(r.date)),
        h('td', {}, h('b', {}, t12(r.time))), h('td', {}, h('b', {}, r.name), h('br'), h('span', { class: 'muted' }, pretty(r.phone), r.notes ? ' · 📝' : '', r.occasion ? ` · ${r.occasion}` : '')),
        h('td', {}, String(r.party)), h('td', {}, r.table_label || '—'), h('td', {}, pill(r.status)), h('td', {}, h('span', { class: 'src' }, r.source)),
        h('td', { class: 'right' }, h('a', { class: 'btn sm wa', href: waLink(r), target: '_blank', rel: 'noopener', onclick: (e) => e.stopPropagation(), 'aria-label': `WhatsApp ${r.name}` }, 'WhatsApp')))))));
  }
  async function renderReservations() {
    const main = clear($('#main'));
    const f = S.filters || (S.filters = { from: S.today, to: addDays(S.today, 30), status: '', q: '', all: false });
    const body = h('div', { class: 'panel' });
    const load = async () => {
      clear(body).append(h('div', { class: 'empty' }, 'Loading…'));
      const p = new URLSearchParams({ from: f.from, to: f.to }); if (!f.all) p.set('outlet', S.outlet); if (f.status) p.set('status', f.status); if (f.q) p.set('q', f.q);
      try { const { reservations } = await api('GET', `/api/admin/reservations?${p}`); clear(body).append(h('h3', {}, `${reservations.length} booking${reservations.length === 1 ? '' : 's'}`), resTable(reservations)); }
      catch (e) { clear(body).append(h('div', { class: 'err' }, e.message)); }
      S.reload = load;
    };
    let qT;
    main.append(h('div', { class: 'bar' }, h('h2', {}, 'Reservations'),
      h('a', { class: 'btn', href: '#', onclick: (e) => { e.preventDefault(); const p = new URLSearchParams({ from: f.from, to: f.to }); if (!f.all) p.set('outlet', S.outlet); if (f.status) p.set('status', f.status); if (f.q) p.set('q', f.q); location.href = `/api/admin/reservations/export.csv?${p}`; } }, '⭳ Export CSV'),
      h('button', { class: 'btn primary', onclick: () => bookingDialog() }, '＋ New booking')),
    h('div', { class: 'filters' },
      outletSelect(load),
      h('label', { class: 'toggle' }, h('input', { type: 'checkbox', checked: f.all, onchange: (e) => { f.all = e.target.checked; load(); } }), 'All outlets'),
      h('input', { type: 'date', value: f.from, 'aria-label': 'From', onchange: (e) => { f.from = e.target.value || f.from; load(); } }),
      h('input', { type: 'date', value: f.to, 'aria-label': 'To', onchange: (e) => { f.to = e.target.value || f.to; load(); } }),
      h('select', { 'aria-label': 'Status', onchange: (e) => { f.status = e.target.value; load(); } }, h('option', { value: '' }, 'Any status'), Object.entries(STATUS).map(([k, v]) => h('option', { value: k, selected: f.status === k }, v))),
      h('input', { type: 'search', placeholder: 'Search name, phone, ref…', value: f.q, 'aria-label': 'Search', oninput: (e) => { clearTimeout(qT); qT = setTimeout(() => { f.q = e.target.value; load(); }, 300); } })),
    body);
    load();
  }

  // ---------- reservation detail ----------
  async function openRes(id) {
    try { detailDialog((await api('GET', `/api/admin/reservations/${id}`)).reservation); } catch (e) { toast(e.message); }
  }
  function detailDialog(r) {
    const o = outletOf(r.outlet_id); const dlg = h('dialog', {}); const err = h('div', { class: 'err', role: 'alert' });
    const done = () => { dlg.close(); dlg.remove(); renderTab(); if (S.reload && S.tab === 'reservations') S.reload(); };
    const setStatus = async (s) => {
      clear(err);
      if (s === 'cancelled' && !confirm('Cancel this booking?')) return;
      try { await api('PATCH', `/api/admin/reservations/${r.id}`, { status: s }); toast(`Marked ${STATUS[s].toLowerCase()}`); done(); } catch (e) { err.textContent = e.message; }
    };
    const tables = o.tables.filter((t) => t.active);
    const date = h('input', { type: 'date', id: 'eDate', value: r.date }); const time = h('input', { type: 'time', id: 'eTime', value: r.time, step: 900 });
    const party = h('input', { type: 'number', id: 'eParty', min: 1, max: 60, value: r.party });
    const table = h('select', { id: 'eTable' }, h('option', { value: '' }, 'Auto-assign'), tables.filter((t) => t.seats >= r.party || t.id === r.table_id).map((t) => h('option', { value: t.id, selected: t.id === r.table_id }, `${t.label} (${t.seats} seats)`)));
    const f = (l, el, id) => h('div', { class: 'field' }, h('label', { for: id }, l), el);
    dlg.append(h('div', { class: 'dlg' },
      h('h3', {}, r.name), h('div', { class: 'sub' }, `${r.ref} · ${o.short} · booked via ${r.source}`),
      h('div', {}, pill(r.status), ' ', h('span', { class: 'muted' }, `${pretty(r.phone)}${r.email ? ' · ' + r.email : ''}`)),
      r.notes ? h('p', {}, h('b', {}, 'Guest note: '), r.notes) : null, r.occasion ? h('p', { style: 'margin:4px 0' }, h('b', {}, 'Occasion: '), r.occasion) : null,
      h('div', { class: 'status-row' },
        r.status === 'confirmed' && h('button', { class: 'btn dark sm', onclick: () => setStatus('seated') }, 'Seat guests'),
        r.status === 'seated' && h('button', { class: 'btn dark sm', onclick: () => setStatus('completed') }, 'Complete'),
        r.status === 'confirmed' && h('button', { class: 'btn sm', onclick: () => setStatus('no_show') }, 'No-show'),
        ['cancelled', 'no_show', 'completed'].includes(r.status) && h('button', { class: 'btn sm', onclick: () => setStatus('confirmed') }, 'Restore'),
        ['confirmed', 'seated'].includes(r.status) && h('button', { class: 'btn danger sm', onclick: () => setStatus('cancelled') }, 'Cancel booking'),
        h('a', { class: 'btn wa sm', href: waLink(r), target: '_blank', rel: 'noopener' }, 'WhatsApp guest'), h('a', { class: 'btn sm', href: `tel:${r.phone}` }, 'Call')),
      h('div', { class: 'row3' }, f('Date', date, 'eDate'), f('Time', time, 'eTime'), f('Guests', party, 'eParty')),
      h('div', { class: 'row' }, f('Table', table, 'eTable'), f('Guest name', h('input', { id: 'eName', value: r.name, maxlength: 80 }), 'eName')),
      f('Staff notes (private)', h('textarea', { id: 'eInt', maxlength: 500 }, r.internal_notes || ''), 'eInt'), err,
      h('div', { class: 'foot' }, h('button', { class: 'btn', onclick: () => { dlg.close(); dlg.remove(); } }, 'Close'),
        h('button', { class: 'btn primary', onclick: async () => {
          clear(err);
          try {
            await api('PATCH', `/api/admin/reservations/${r.id}`, { date: date.value, time: time.value, party: Number(party.value), table_id: table.value || null, name: $('#eName').value, internal_notes: $('#eInt').value });
            toast('Booking updated'); done();
          } catch (e) { err.textContent = e.message; }
        } }, 'Save changes'))));
    document.body.append(dlg); dlg.showModal(); dlg.addEventListener('close', () => dlg.remove());
  }

  // ---------- new booking ----------
  function bookingDialog() {
    const dlg = h('dialog', {}); const err = h('div', { class: 'err', role: 'alert' });
    const st = { outlet: S.outlet, date: S.date >= S.today ? S.date : S.today, party: 2, time: null };
    const slotBox = h('div', { class: 'slotpick' }); const dInput = h('input', { type: 'date', id: 'nDate', value: st.date }); const pInput = h('input', { type: 'number', id: 'nParty', min: 1, max: 60, value: 2 });
    const oSel = h('select', { id: 'nOut' }, S.outlets.map((o) => h('option', { value: o.id, selected: o.id === st.outlet }, o.short)));
    async function slots() {
      st.outlet = oSel.value; st.date = dInput.value; st.party = Number(pInput.value) || 1; st.time = null;
      clear(slotBox).append(h('span', { class: 'muted' }, 'Checking…'));
      try {
        const a = await api('GET', `/api/admin/availability?outlet=${st.outlet}&date=${st.date}&party=${st.party}`); clear(slotBox);
        if (a.closed) return slotBox.append(h('span', { class: 'err' }, a.closed));
        a.slots.forEach((s) => slotBox.append(h('button', { type: 'button', disabled: !s.available, 'aria-pressed': 'false', onclick: (e) => { st.time = s.time; slotBox.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', 'false')); e.target.setAttribute('aria-pressed', 'true'); } }, t12(s.time))));
        if (!a.slots.some((s) => s.available)) slotBox.append(h('span', { class: 'err' }, 'Fully booked for this party size.'));
      } catch (e) { clear(slotBox).append(h('span', { class: 'err' }, e.message)); }
    }
    [oSel, dInput, pInput].forEach((x) => x.addEventListener('change', slots));
    const f = (l, el, id) => h('div', { class: 'field' }, h('label', { for: id }, l), el);
    dlg.append(h('div', { class: 'dlg' }, h('h3', {}, 'New booking'), h('div', { class: 'sub' }, 'Phone, walk-in or staff booking. Availability is live.'),
      h('div', { class: 'row3' }, f('Outlet', oSel, 'nOut'), f('Date', dInput, 'nDate'), f('Guests', pInput, 'nParty')),
      h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Time'), slotBox),
      h('div', { class: 'row' }, f('Guest name', h('input', { id: 'nName', maxlength: 80 }), 'nName'), f('Mobile', h('input', { id: 'nPhone', type: 'tel', placeholder: '98765 43210' }), 'nPhone')),
      h('div', { class: 'row' }, f('Source', h('select', { id: 'nSrc' }, [['phone', 'Phone call'], ['walkin', 'Walk-in'], ['admin', 'Other']].map(([v, l]) => h('option', { value: v }, l))), 'nSrc'), f('Email (optional)', h('input', { id: 'nEmail', type: 'email' }), 'nEmail')),
      f('Notes', h('textarea', { id: 'nNotes', maxlength: 500, placeholder: 'Guest requests, occasion…' }), 'nNotes'), err,
      h('div', { class: 'foot' }, h('button', { class: 'btn', onclick: () => dlg.close() }, 'Cancel'),
        h('button', { class: 'btn primary', id: 'nSave', onclick: async (e) => {
          clear(err); if (!st.time) { err.textContent = 'Choose a time.'; return; }
          e.target.disabled = true;
          try {
            const { reservation } = await api('POST', '/api/admin/reservations', { outlet_id: st.outlet, date: st.date, time: st.time, party: st.party, name: $('#nName').value, phone: $('#nPhone').value, email: $('#nEmail').value, notes: $('#nNotes').value, source: $('#nSrc').value });
            toast(`Booked · ${reservation.ref} · table ${reservation.table_label}`); S.outlet = st.outlet; S.date = st.date; dlg.close(); renderTab();
          } catch (x) { err.textContent = x.message; e.target.disabled = false; }
        } }, 'Create booking'))));
    document.body.append(dlg); dlg.showModal(); dlg.addEventListener('close', () => dlg.remove()); slots();
  }

  // ---------- settings ----------
  async function renderSettings() {
    const main = clear($('#main'));
    main.append(h('div', { class: 'bar' }, h('h2', {}, 'Settings'), outletSelect(async () => { S.outlets = (await api('GET', '/api/admin/outlets')).outlets; renderSettings(); })));
    S.outlets = (await api('GET', '/api/admin/outlets')).outlets;
    const o = outletOf(S.outlet);
    main.append(outletPanel(o), tablesPanel(o), h('div', { class: 'grid2' }, blackoutPanel(), accountPanel()), await auditPanel());
  }
  function outletPanel(o) {
    const msg = h('div', { class: 'ok' }); const err = h('div', { class: 'err' });
    const hoursBox = h('div', {}); let hours = o.hours.map((x) => ({ ...x }));
    const drawHours = () => { clear(hoursBox); hours.forEach((x, i) => hoursBox.append(h('div', { class: 'hrow' },
      h('input', { type: 'time', value: x.open, 'aria-label': 'Opens', onchange: (e) => { x.open = e.target.value; } }),
      h('input', { type: 'time', value: x.close === '24:00' ? '23:59' : x.close, 'aria-label': 'Closes', onchange: (e) => { x.close = e.target.value === '23:59' ? '24:00' : e.target.value; } }),
      hours.length > 1 ? h('button', { class: 'btn sm danger', type: 'button', onclick: () => { hours.splice(i, 1); drawHours(); } }, 'Remove') : h('span')))); };
    drawHours();
    const closed = new Set(o.closed_days); const dn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const num = (id, l, v, hint) => h('div', { class: 'field' }, h('label', { for: id }, l), h('input', { id, type: 'number', value: v }), hint && h('span', { class: 'muted', style: 'font-size:.72rem' }, hint));
    const txt = (id, l, v) => h('div', { class: 'field' }, h('label', { for: id }, l), h('input', { id, value: v }));
    return h('div', { class: 'panel' }, h('h3', {}, `${o.short} · outlet & rules`),
      h('div', { class: 'row', style: 'display:grid;grid-template-columns:1fr 1fr;gap:12px' }, txt('sName', 'Name', o.name), txt('sPhone', 'Phone', o.phone)),
      txt('sAddr', 'Address', o.address), txt('sMap', 'Map link', o.map_url || ''),
      h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Service hours (split shifts supported)'), hoursBox, h('button', { class: 'btn sm', type: 'button', onclick: () => { if (hours.length < 4) { hours.push({ open: '18:00', close: '22:00' }); drawHours(); } } }, '＋ Add service period')),
      h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Closed on'), h('div', { class: 'days' }, dn.map((d, i) => h('label', {}, h('input', { type: 'checkbox', checked: closed.has(i), onchange: (e) => { e.target.checked ? closed.add(i) : closed.delete(i); } }), d)))),
      h('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px' },
        num('sSlot', 'Slot interval (min)', o.slot_minutes), num('sDine', 'Dining duration (min)', o.dining_minutes, 'How long a table is held'), num('sMin', 'Min party', o.min_party), num('sMax', 'Max party (online)', o.max_party),
        num('sAdv', 'Book up to (days ahead)', o.advance_days), num('sLead', 'Min lead time (min)', o.lead_minutes), num('sLast', 'Last seating before close (min)', o.last_seating_minutes), num('sCan', 'Online cancel cut-off (min)', o.cancel_cutoff_minutes)),
      h('label', { class: 'toggle', style: 'margin:6px 0' }, h('input', { id: 'sOnline', type: 'checkbox', checked: o.online_booking }), 'Accept online bookings (untick to pause and ask guests to call)'),
      h('label', { class: 'toggle', style: 'margin:6px 0 14px' }, h('input', { id: 'sActive', type: 'checkbox', checked: o.active }), 'Outlet visible on the public site'),
      err, msg, h('button', { class: 'btn primary', onclick: async () => {
        clear(err); clear(msg); const n = (id) => Number($('#' + id).value);
        try {
          await api('PUT', `/api/admin/outlets/${o.id}`, { name: $('#sName').value, phone: $('#sPhone').value, address: $('#sAddr').value, map_url: $('#sMap').value, hours, closed_days: [...closed],
            slot_minutes: n('sSlot'), dining_minutes: n('sDine'), min_party: n('sMin'), max_party: n('sMax'), advance_days: n('sAdv'), lead_minutes: n('sLead'), last_seating_minutes: n('sLast'), cancel_cutoff_minutes: n('sCan'),
            online_booking: $('#sOnline').checked, active: $('#sActive').checked });
          msg.textContent = 'Saved. Changes apply to new bookings immediately.'; toast('Settings saved');
        } catch (e) { err.textContent = e.message; }
      } }, 'Save outlet settings'));
  }
  function tablesPanel(o) {
    const err = h('div', { class: 'err' }); const list = h('div', {});
    const draw = () => { clear(list); o.tables.forEach((t) => {
      const lbl = h('input', { value: t.label, maxlength: 12, 'aria-label': 'Label' }); const seats = h('input', { type: 'number', min: 1, max: 40, value: t.seats, 'aria-label': 'Seats' }); const area = h('input', { value: t.area || '', placeholder: 'Area (optional)', 'aria-label': 'Area' });
      list.append(h('div', { class: 'tbl-edit', style: t.active ? '' : 'opacity:.55' }, lbl, seats, area,
        h('button', { class: 'btn sm', onclick: async () => { clear(err); try { await api('PATCH', `/api/admin/tables/${t.id}`, { label: lbl.value, seats: Number(seats.value), area: area.value }); toast('Table saved'); } catch (e) { err.textContent = e.message; } } }, 'Save'),
        h('button', { class: `btn sm ${t.active ? 'danger' : ''}`, onclick: async () => { clear(err); try { await api('PATCH', `/api/admin/tables/${t.id}`, { active: !t.active }); renderSettings(); } catch (e) { err.textContent = e.message; } } }, t.active ? 'Disable' : 'Enable')));
    }); };
    draw();
    const nl = h('input', { placeholder: 'Label e.g. A20', maxlength: 12, 'aria-label': 'New table label' }); const ns = h('input', { type: 'number', placeholder: 'Seats', min: 1, max: 40, 'aria-label': 'New table seats' });
    return h('div', { class: 'panel' }, h('h3', {}, `Tables (${o.tables.filter((t) => t.active).length} active · ${o.tables.filter((t) => t.active).reduce((a, t) => a + t.seats, 0)} seats)`),
      h('p', { class: 'muted', style: 'margin-top:0' }, 'The system always seats a party at the smallest free table that fits. Keep this list in line with your real floor plan.'),
      list, err, h('div', { class: 'tbl-edit', style: 'margin-top:12px' }, nl, ns, h('span'),
        h('button', { class: 'btn sm primary', onclick: async () => { clear(err); try { await api('POST', `/api/admin/outlets/${o.id}/tables`, { label: nl.value, seats: Number(ns.value) }); renderSettings(); } catch (e) { err.textContent = e.message; } } }, 'Add table'), h('span')));
  }
  function blackoutPanel() {
    const box = h('div', {}); const err = h('div', { class: 'err' });
    const d = h('input', { type: 'date', min: S.today, 'aria-label': 'Date' }); const rs = h('input', { placeholder: 'Reason (e.g. Private event)', maxlength: 120, 'aria-label': 'Reason' });
    const sc = h('select', { 'aria-label': 'Applies to' }, h('option', { value: '' }, 'All outlets'), S.outlets.map((o) => h('option', { value: o.id }, o.short)));
    const load = async () => { const { blackouts } = await api('GET', '/api/admin/blackouts'); clear(box);
      if (!blackouts.length) box.append(h('div', { class: 'muted' }, 'No upcoming closures.'));
      blackouts.forEach((b) => box.append(h('div', { style: 'display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-bottom:1px solid var(--line)' },
        h('span', {}, h('b', {}, longDate(b.date)), ` · ${b.outlet_id ? outletOf(b.outlet_id)?.short : 'All outlets'}`, b.reason ? ` · ${b.reason}` : ''),
        h('button', { class: 'btn sm danger', onclick: async () => { await api('DELETE', `/api/admin/blackouts/${b.id}`); load(); } }, 'Remove')))); };
    load();
    return h('div', { class: 'panel' }, h('h3', {}, 'Closures & holidays'), h('p', { class: 'muted', style: 'margin-top:0' }, 'Closed dates are blocked for online booking. Existing bookings are not cancelled automatically.'),
      box, h('div', { style: 'display:grid;gap:8px;margin-top:12px' }, d, sc, rs, err, h('button', { class: 'btn primary', onclick: async () => { clear(err); try { await api('POST', '/api/admin/blackouts', { date: d.value, outlet_id: sc.value || null, reason: rs.value }); d.value = ''; rs.value = ''; load(); } catch (e) { err.textContent = e.message; } } }, 'Add closure')));
  }
  function accountPanel() {
    const err = h('div', { class: 'err' }); const ok = h('div', { class: 'ok' });
    return h('div', { class: 'panel' }, h('h3', {}, 'Account'), h('p', { class: 'muted', style: 'margin-top:0' }, `Signed in as ${S.me.username}`),
      h('div', { class: 'field' }, h('label', { for: 'pwC' }, 'Current password'), h('input', { id: 'pwC', type: 'password', autocomplete: 'current-password' })),
      h('div', { class: 'field' }, h('label', { for: 'pwN' }, 'New password (10+ characters)'), h('input', { id: 'pwN', type: 'password', autocomplete: 'new-password' })), err, ok,
      h('button', { class: 'btn dark', onclick: async () => { clear(err); clear(ok); try { await api('POST', '/api/admin/password', { current: $('#pwC').value, next: $('#pwN').value }); ok.textContent = 'Password changed.'; $('#pwC').value = ''; $('#pwN').value = ''; } catch (e) { err.textContent = e.message; } } }, 'Change password'));
  }
  async function auditPanel() {
    const { audit } = await api('GET', '/api/admin/audit');
    return h('div', { class: 'panel' }, h('h3', {}, 'Activity log'), h('div', { class: 'tw', style: 'max-height:320px;overflow:auto' }, h('table', { class: 'list' },
      h('thead', {}, h('tr', {}, ...['When (UTC)', 'Who', 'Action', 'Detail'].map((x) => h('th', {}, x)))),
      h('tbody', {}, audit.slice(0, 60).map((a) => h('tr', {}, h('td', {}, a.at), h('td', {}, a.actor), h('td', {}, a.action), h('td', { class: 'muted', style: 'max-width:340px;overflow-wrap:anywhere;font-size:.74rem' }, a.detail || '')))))));
  }

  boot();
})();
