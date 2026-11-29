(async function () {
  // Calls the API and sends you to the login page if the session has expired.
  async function call(url, opts) {
    try { return await api(url, opts); }
    catch (e) { if (e.status === 401) location.replace('/admin-login.html'); throw e; }
  }

  let me;
  try { me = await api('/api/admin/me'); } catch { location.replace('/admin-login.html'); return; }
  $('#who').textContent = me.username;

  const IMAGES = [['/images/symposium.svg', 'Symposium'], ['/images/webdev.svg', 'Web development'], ['/images/ai.svg', 'AI and ML'],
    ['/images/coding.svg', 'Coding'], ['/images/cultural.svg', 'Cultural'], ['/images/expo.svg', 'Expo'], ['/images/default.svg', 'General']];
  $('#ev_image').innerHTML = IMAGES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');

  let pendingEvent = ''; // event chosen via the "Registrations" button on the Events table
  const fail = (err) => { if (err.status !== 401) toast(err.message, 'error'); };
  const statusBadge = (e) => e.status === 'completed' ? '<span class="badge badge-muted">Completed</span>'
    : e.seats_left <= 0 ? '<span class="badge badge-err">Full</span>' : '<span class="badge badge-ok">Upcoming</span>';

  // ---------- Navigation ----------
  const VIEWS = ['dashboard', 'events', 'registrations'];
  function route() {
    let v = location.hash.slice(1);
    if (!VIEWS.includes(v)) v = 'dashboard';
    VIEWS.forEach((x) => { $('#view-' + x).hidden = x !== v; });
    $$('.sidebar [data-view]').forEach((a) => { if (a.dataset.view === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('#sidebar').classList.remove('open');
    ({ dashboard: loadDashboard, events: loadEvents, registrations: loadRegistrations })[v]();
  }
  window.addEventListener('hashchange', route);
  $('#sideToggle').addEventListener('click', () => $('#sidebar').classList.toggle('open'));
  $('#logoutBtn').addEventListener('click', async () => {
    try { await api('/api/admin/logout', { method: 'POST' }); } catch { /* ignore */ }
    location.replace('/admin-login.html');
  });
  $$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) d.close(); }));

  // ---------- Dashboard ----------
  async function loadDashboard() {
    $('#stats').innerHTML = loadingHTML();
    try {
      const s = await call('/api/admin/stats');
      const card = (n, l, sub = '') => `<div class="card stat"><div class="num">${n}</div><div class="lbl">${l}</div><div class="sub">${sub}</div></div>`;
      $('#stats').innerHTML = card(s.totalEvents, 'Total events') +
        card(s.totalStudents, 'Students registered', `${s.totalRegistrations} registrations in total`) +
        card(s.upcomingEvents, 'Upcoming events') + card(s.completedEvents, 'Completed events');
      $('#fillList').innerHTML = s.upcoming.length ? s.upcoming.map((e) => {
        const pct = Math.round((e.registered / e.capacity) * 100);
        return `<div class="fill-row"><div class="top"><span>${esc(e.title)}</span><span>${e.registered}/${e.capacity}</span></div>
          <div class="seats"><div class="bar"><i class="${pct >= 100 ? 'full' : pct >= 80 ? 'hot' : ''}" style="width:${Math.min(pct, 100)}%"></i></div></div></div>`;
      }).join('') : '<p class="muted">No upcoming events.</p>';
      $('#recentList').innerHTML = s.recent.length ? s.recent.map((r) =>
        `<div class="fill-row"><div class="top"><span>${esc(r.name)}</span><span class="muted">${esc(r.register_number)}</span></div>
         <div class="muted" style="font-size:.85rem">${esc(r.event_title)}</div></div>`).join('') : '<p class="muted">No registrations yet.</p>';
    } catch (err) { $('#stats').innerHTML = `<div class="alert alert-err">${esc(err.message)}</div>`; }
  }

  // ---------- Events ----------
  let events = [];
  async function loadEvents() {
    $('#eventsTable').innerHTML = loadingHTML();
    try {
      events = await call('/api/admin/events');
      events.sort((a, b) => b.event_date.localeCompare(a.event_date));
      $('#eventsTable').innerHTML = events.length ? `<table class="stack"><thead><tr><th>Event</th><th>Date and time</th><th>Venue</th><th>Seats</th><th>Status</th><th></th></tr></thead><tbody>` +
        events.map((e) => `<tr>
          <td data-label="Event"><strong>${esc(e.title)}</strong></td>
          <td data-label="Date">${formatDate(e.event_date)}, ${formatTime(e.event_time)}</td>
          <td data-label="Venue">${esc(e.venue)}</td>
          <td data-label="Seats">${e.registered} / ${e.capacity}</td>
          <td data-label="Status">${statusBadge(e)}</td>
          <td class="actions"><div class="row-actions">
            <button class="btn btn-ghost btn-sm" data-edit="${e.id}">Edit</button>
            <button class="btn btn-ghost btn-sm" data-regs="${e.id}">Registrations</button>
            <button class="btn btn-danger btn-sm" data-del="${e.id}">Delete</button></div></td></tr>`).join('') + '</tbody></table>'
        : '<div class="empty">No events yet. Add your first event.</div>';
    } catch (err) { $('#eventsTable').innerHTML = `<div class="alert alert-err" style="margin:1rem">${esc(err.message)}</div>`; }
  }

  $('#eventsTable').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.edit) openEventForm(events.find((x) => x.id === Number(b.dataset.edit)));
    if (b.dataset.regs) { pendingEvent = b.dataset.regs; $('#fEvent').value = pendingEvent; location.hash = '#registrations'; }
    if (b.dataset.del) {
      const ev = events.find((x) => x.id === Number(b.dataset.del));
      const extra = ev.registered ? ` This will also remove its ${ev.registered} registration${ev.registered > 1 ? 's' : ''}.` : '';
      if (!(await confirmDialog(`Delete "${ev.title}"?${extra} This cannot be undone.`, 'Delete event'))) return;
      try { await call('/api/admin/events/' + ev.id, { method: 'DELETE' }); toast('Event deleted'); loadEvents(); }
      catch (err) { fail(err); }
    }
  });

  const evDialog = $('#eventDialog');
  const evForm = $('#eventForm');
  let editingId = null;
  function openEventForm(ev) {
    editingId = ev ? ev.id : null;
    evForm.reset();
    showFieldErrors(evForm, {});
    $('#eventAlert').innerHTML = '';
    $('#eventDlgTitle').textContent = ev ? 'Edit event' : 'Add event';
    $('#capHint').textContent = ev ? `${ev.registered} students already registered. Capacity cannot go below this.` : '';
    if (ev) for (const k of ['title', 'description', 'event_date', 'event_time', 'venue', 'capacity', 'image']) evForm.elements[k].value = ev[k];
    evDialog.showModal();
  }
  $('#addEventBtn').addEventListener('click', () => openEventForm(null));
  evForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#eventAlert').innerHTML = '';
    const data = Object.fromEntries(new FormData(evForm));
    try {
      await withBusy($('#eventSaveBtn'), () => call(editingId ? '/api/admin/events/' + editingId : '/api/admin/events',
        { method: editingId ? 'PUT' : 'POST', body: data }));
      evDialog.close();
      toast(editingId ? 'Event updated' : 'Event added');
      loadEvents();
    } catch (err) {
      showFieldErrors(evForm, err.fields);
      $('#eventAlert').innerHTML = `<div class="alert alert-err">${esc(err.message)}</div>`;
    }
  });

  // ---------- Registrations ----------
  let filtersReady = false;
  async function setupFilters() {
    if (filtersReady) return;
    const [meta, evs] = await Promise.all([call('/api/meta'), call('/api/admin/events')]);
    const keep = $('#fEvent').value;
    $('#fEvent').innerHTML = '<option value="">All events</option>' + evs.map((e) => `<option value="${e.id}">${esc(e.title)}</option>`).join('');
    $('#fEvent').value = pendingEvent || keep;
    pendingEvent = '';
    $('#fDept').innerHTML = '<option value="">All departments</option>' + meta.departments.map((d) => `<option value="${esc(d.code)}">${esc(d.code)}</option>`).join('');
    filtersReady = true;
  }
  const filterParams = () => new URLSearchParams(Object.entries({
    q: $('#fSearch').value.trim(), event_id: $('#fEvent').value, department: $('#fDept').value, year: $('#fYear').value
  }).filter(([, v]) => v));

  let regs = [];
  async function loadRegistrations() {
    try { await setupFilters(); } catch (err) { return fail(err); }
    $('#regTable').innerHTML = loadingHTML();
    const params = filterParams().toString();
    $('#exportBtn').href = '/api/admin/registrations/export' + (params ? '?' + params : '');
    try {
      regs = await call('/api/admin/registrations' + (params ? '?' + params : ''));
      $('#regCount').textContent = `${regs.length} registration${regs.length === 1 ? '' : 's'}${params ? ' match your filters' : ''}`;
      $('#regTable').innerHTML = regs.length ? `<table class="stack"><thead><tr><th>Registration ID</th><th>Student</th><th>Register no.</th><th>Dept</th><th>Year</th><th>Event</th><th></th></tr></thead><tbody>` +
        regs.map((r) => `<tr>
          <td data-label="ID"><code>${esc(r.reg_code)}</code></td>
          <td data-label="Student">${esc(r.name)}</td>
          <td data-label="Register no.">${esc(r.register_number)}</td>
          <td data-label="Dept">${esc(r.department)}</td>
          <td data-label="Year">${esc(r.year)}</td>
          <td data-label="Event">${esc(r.event_title)}</td>
          <td class="actions"><div class="row-actions">
            <button class="btn btn-ghost btn-sm" data-view-reg="${r.id}">View</button>
            <button class="btn btn-danger btn-sm" data-cancel="${r.id}">Cancel</button></div></td></tr>`).join('') + '</tbody></table>'
        : '<div class="empty">No registrations found.</div>';
    } catch (err) { $('#regTable').innerHTML = `<div class="alert alert-err" style="margin:1rem">${esc(err.message)}</div>`; }
  }

  $('#regTable').addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.viewReg) {
      const r = regs.find((x) => x.id === Number(b.dataset.viewReg));
      $('#regDetails').innerHTML = [
        ['Registration ID', r.reg_code], ['Registered on', formatDateTime(r.registered_at)], ['Name', r.name],
        ['Register number', r.register_number], ['Department', r.department], ['Year', r.year],
        ['Email', r.email], ['Mobile', r.mobile], ['Event', r.event_title],
        ['Event date', formatDate(r.event_date) + ', ' + formatTime(r.event_time)], ['Venue', r.venue]
      ].map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
      $('#regDialog').showModal();
    }
    if (b.dataset.cancel) {
      const r = regs.find((x) => x.id === Number(b.dataset.cancel));
      if (!(await confirmDialog(`Cancel the registration of ${r.name} (${r.register_number}) for "${r.event_title}"? Their seat becomes available again.`, 'Cancel registration'))) return;
      try { await call('/api/admin/registrations/' + r.id, { method: 'DELETE' }); toast('Registration cancelled'); loadRegistrations(); }
      catch (err) { fail(err); }
    }
  });

  let timer;
  $('#fSearch').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(loadRegistrations, 300); });
  ['#fEvent', '#fDept', '#fYear'].forEach((s) => $(s).addEventListener('change', loadRegistrations));
  $('#fClear').addEventListener('click', () => { $('#fSearch').value = ''; $('#fEvent').value = ''; $('#fDept').value = ''; $('#fYear').value = ''; loadRegistrations(); });

  route();
})();
