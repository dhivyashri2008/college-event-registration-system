(function () {
  const form = $('#statusForm');
  const out = $('#result');

  async function lookup(code) {
    out.innerHTML = loadingHTML('Checking');
    try {
      const r = await api('/api/registrations/status/' + encodeURIComponent(code));
      const done = r.status === 'completed';
      out.innerHTML = `<div class="alert ${done ? '' : 'alert-ok'}" style="${done ? 'background:#e9ecf3' : ''}">
          <strong>${done ? 'Event completed' : 'Registration confirmed'}</strong></div>
        <dl class="detail-list">
          <dt>Registration ID</dt><dd>${esc(r.reg_code)}</dd>
          <dt>Name</dt><dd>${esc(r.name)}</dd>
          <dt>Register number</dt><dd>${esc(r.register_number)}</dd>
          <dt>Department</dt><dd>${esc(r.department)}, Year ${esc(r.year)}</dd>
          <dt>Event</dt><dd>${esc(r.event_title)}</dd>
          <dt>Date and time</dt><dd>${formatDate(r.event_date)}, ${formatTime(r.event_time)}</dd>
          <dt>Venue</dt><dd>${esc(r.venue)}</dd>
          <dt>Registered on</dt><dd>${formatDateTime(r.registered_at)}</dd>
        </dl>`;
    } catch (err) {
      out.innerHTML = `<div class="alert alert-err">${esc(err.message)}</div>`;
    }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const code = form.elements.code.value.trim().toUpperCase();
    showFieldErrors(form, code ? {} : { code: 'Enter your registration ID.' });
    if (!code) return;
    await withBusy($('#checkBtn'), () => lookup(code));
  });

  const prefill = new URLSearchParams(location.search).get('id');
  if (prefill) { form.elements.code.value = prefill; lookup(prefill.toUpperCase()); }
})();
