/* Shared helpers used by every page. */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Escape text before putting it into innerHTML (prevents script injection).
const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICON = {
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  cal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
  seat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3-5.5 6.5-5.5s5.9 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.8c2 .6 3.2 2.3 3.5 5.2"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  menu: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>'
};

class ApiError extends Error {
  constructor(message, status, fields) { super(message); this.status = status; this.fields = fields || {}; }
}

// fetch() wrapper: sends/receives JSON and turns failures into ApiError.
async function api(url, options = {}) {
  const opts = { credentials: 'same-origin', headers: {}, ...options };
  if (opts.body && typeof opts.body !== 'string') {
    opts.body = JSON.stringify(opts.body);
    opts.headers['Content-Type'] = 'application/json';
  }
  let res;
  try { res = await fetch(url, opts); }
  catch { throw new ApiError('Cannot reach the server. Check that it is running.', 0); }
  let data = null;
  try { data = await res.json(); } catch { /* empty body */ }
  if (!res.ok) throw new ApiError((data && data.error) || 'Something went wrong.', res.status, data && data.fields);
  return data;
}

// ----- Date helpers -----
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function dateParts(d) { const [y, m, day] = d.split('-').map(Number); return { y, day, mon: MONTHS[m - 1] }; }
function formatDate(d) {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
function formatTime(t) {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
}
// The database stores UTC; show it in the viewer's local time.
function formatDateTime(s) {
  return new Date(s.replace(' ', 'T') + 'Z').toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

// ----- Notifications -----
function toast(message, type = 'success') {
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + (type === 'error' ? 'error' : '');
  t.textContent = message;
  box.appendChild(t);
  setTimeout(() => t.remove(), 4500);
}

// Confirmation popup. Usage: if (await confirmDialog('Delete?', 'Delete')) { ... }
function confirmDialog(message, okLabel = 'Confirm', title = 'Are you sure?') {
  return new Promise((resolve) => {
    const dlg = document.createElement('dialog');
    dlg.innerHTML = `<div class="dlg-head"><h3>${esc(title)}</h3></div>
      <div class="dlg-body"><p style="margin:0">${esc(message)}</p></div>
      <div class="dlg-foot"><button class="btn btn-ghost" data-v="0">Cancel</button><button class="btn btn-danger" data-v="1">${esc(okLabel)}</button></div>`;
    document.body.appendChild(dlg);
    let answer = false;
    dlg.addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (b) { answer = b.dataset.v === '1'; dlg.close(); } });
    dlg.addEventListener('close', () => { dlg.remove(); resolve(answer); });
    dlg.showModal();
  });
}

// Button with a spinner while an async action runs.
async function withBusy(btn, fn) {
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner"></span> Please wait';
  try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = original; }
}

const loadingHTML = (text = 'Loading') => `<div class="loading"><span class="spinner"></span>${esc(text)}...</div>`;

// ----- Field errors (forms) -----
function showFieldErrors(form, fields = {}) {
  $$('.field', form).forEach((f) => { f.classList.remove('invalid'); const e = $('.field-error', f); if (e) e.textContent = ''; });
  let first = null;
  for (const [name, msg] of Object.entries(fields)) {
    const input = form.elements[name];
    if (!input) continue;
    const wrap = input.closest('.field');
    wrap.classList.add('invalid');
    $('.field-error', wrap).textContent = msg;
    first = first || input;
  }
  if (first) first.focus();
}

// ----- Site layout (header + footer) for student pages -----
function renderLayout() {
  const page = document.body.dataset.page;
  const link = (href, key, label, cls = '') =>
    `<li><a href="${href}" class="${cls}" ${page === key ? 'aria-current="page"' : ''}>${label}</a></li>`;
  const header = $('#site-header');
  if (header) {
    header.className = 'site-header';
    header.innerHTML = `<div class="container nav">
      <a class="brand" href="/"><img class="brand-mark" src="/images/favicon.svg" alt="">CampusEvents</a>
      <button class="nav-toggle" id="navToggle" aria-label="Open menu" aria-expanded="false">${ICON.menu}</button>
      <ul class="nav-links" id="navLinks">
        ${link('/', 'home', 'Home')}${link('/events.html', 'events', 'Events')}
        ${link('/registration-status.html', 'status', 'Check status')}${link('/admin-login.html', 'admin', 'Admin', 'nav-admin')}
      </ul></div>`;
    $('#navToggle').addEventListener('click', (e) => {
      const open = $('#navLinks').classList.toggle('open');
      e.currentTarget.setAttribute('aria-expanded', open);
    });
  }
  const footer = $('#site-footer');
  if (footer) {
    footer.className = 'site-footer';
    footer.innerHTML = `<div class="container footer-inner"><span>College Event Registration System</span><span>Questions? Contact the event coordinator at your department office.</span></div>`;
  }
}

// ----- Event card -----
function eventCard(e) {
  const p = dateParts(e.event_date);
  const done = e.status === 'completed';
  const full = !done && e.seats_left <= 0;
  const pct = Math.min(100, Math.round((e.registered / e.capacity) * 100));
  const badge = done ? '<span class="badge badge-muted">Completed</span>'
    : full ? '<span class="badge badge-err">Full</span>'
    : e.seats_left <= 10 ? '<span class="badge badge-warn">Few seats left</span>' : '';
  const seatText = done ? 'Event has ended' : full ? 'No seats left' : `${e.seats_left} of ${e.capacity} seats left`;
  const barClass = full ? 'full' : pct >= 80 ? 'hot' : '';
  const reg = done || full
    ? `<span class="btn btn-primary btn-sm" aria-disabled="true">${done ? 'Closed' : 'Event full'}</span>`
    : `<a class="btn btn-primary btn-sm" href="/register.html?event=${e.id}">Register</a>`;
  return `<article class="card event-card">
    <a class="event-img" href="/event-details.html?id=${e.id}" tabindex="-1" aria-hidden="true">
      <img src="${esc(e.image)}" alt="" loading="lazy">
      <span class="date-chip"><b>${p.day}</b>${p.mon}</span>${badge}</a>
    <div class="card-body">
      <h3><a href="/event-details.html?id=${e.id}">${esc(e.title)}</a></h3>
      <p class="clamp">${esc(e.description)}</p>
      <ul class="meta"><li>${ICON.clock}${formatTime(e.event_time)}</li><li>${ICON.pin}${esc(e.venue)}</li></ul>
      <div class="seats"><div class="bar"><i class="${barClass}" style="width:${pct}%"></i></div><span>${seatText}</span></div>
      <div class="card-actions"><a class="btn btn-ghost btn-sm" href="/event-details.html?id=${e.id}">View details</a>${reg}</div>
    </div></article>`;
}

document.addEventListener('DOMContentLoaded', renderLayout);
