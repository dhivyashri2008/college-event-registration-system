(async function () {
  const form = $('#regForm');
  let events = [];

  // ---- Load dropdown options ----
  try {
    const [meta, list] = await Promise.all([api('/api/meta'), api('/api/events?status=upcoming')]);
    events = list;
    $('#department').innerHTML = '<option value="">Select department</option>' +
      meta.departments.map((d) => `<option value="${esc(d.code)}">${esc(d.code)} - ${esc(d.label)}</option>`).join('');
    $('#year').innerHTML = '<option value="">Select year</option>' +
      meta.years.map((y) => `<option value="${y}">Year ${y}</option>`).join('');
    $('#event_id').innerHTML = '<option value="">Select an event</option>' + events.map((e) =>
      `<option value="${e.id}" ${e.seats_left <= 0 ? 'disabled' : ''}>${esc(e.title)} (${formatDate(e.event_date)})${e.seats_left <= 0 ? ' - Full' : ''}</option>`).join('');
    const pre = new URLSearchParams(location.search).get('event');
    if (pre && events.some((e) => String(e.id) === pre && e.seats_left > 0)) $('#event_id').value = pre;
    updateSeatHint();
  } catch (err) {
    $('#formAlert').innerHTML = `<div class="alert alert-err">${esc(err.message)}</div>`;
  }

  function updateSeatHint() {
    const e = events.find((x) => String(x.id) === $('#event_id').value);
    $('#seatHint').textContent = e ? `${e.seats_left} of ${e.capacity} seats left. ${formatDate(e.event_date)}, ${formatTime(e.event_time)}, ${e.venue}.` : '';
  }
  $('#event_id').addEventListener('change', updateSeatHint);

  // ---- Browser-side validation (the server checks everything again) ----
  function check(v) {
    const err = {};
    if (!/^[A-Za-z][A-Za-z .'-]{1,59}$/.test(v.name.trim())) err.name = 'Enter your full name (letters only).';
    if (!/^[A-Za-z0-9]{5,20}$/.test(v.register_number.trim())) err.register_number = 'Use 5-20 letters or digits, no spaces.';
    if (!v.department) err.department = 'Choose your department.';
    if (!v.year) err.year = 'Choose your year of study.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) err.email = 'Enter a valid email address.';
    if (!/^[6-9]\d{9}$/.test(v.mobile.replace(/[\s-]/g, '').replace(/^(\+91|0)/, ''))) err.mobile = 'Enter a valid 10-digit mobile number.';
    if (!v.event_id) err.event_id = 'Choose an event.';
    return err;
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    $('#formAlert').innerHTML = '';
    const data = Object.fromEntries(new FormData(form));
    const problems = check(data);
    showFieldErrors(form, problems);
    if (Object.keys(problems).length) return;

    try {
      const r = await withBusy($('#submitBtn'), () => api('/api/registrations', { method: 'POST', body: data }));
      $('#codeOut').textContent = r.reg_code;
      $('#statusLink').href = '/registration-status.html?id=' + encodeURIComponent(r.reg_code);
      $('#confirmList').innerHTML = [
        ['Name', r.name], ['Register number', r.register_number], ['Event', r.event.title],
        ['Date', formatDate(r.event.event_date) + ', ' + formatTime(r.event.event_time)], ['Venue', r.event.venue]
      ].map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
      $('#formCard').hidden = true;
      $('#confirmCard').hidden = false;
      $('.page-head h1').textContent = 'Registration complete';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      toast('Registration successful');
      $('#copyBtn').addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(r.reg_code); toast('Registration ID copied'); }
        catch { toast('Select the ID and copy it manually', 'error'); }
      });
    } catch (err) {
      showFieldErrors(form, err.fields);
      $('#formAlert').innerHTML = `<div class="alert alert-err">${esc(err.message)}</div>`;
      toast(err.message, 'error');
      // If seats ran out while the form was open, refresh the list.
      if (err.status === 409 || err.status === 400) {
        api('/api/events?status=upcoming').then((l) => { events = l; updateSeatHint(); }).catch(() => {});
      }
    }
  });
})();
