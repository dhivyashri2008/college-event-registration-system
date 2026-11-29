(async function () {
  const ticket = $('#heroTicket');
  const featured = $('#featured');
  featured.innerHTML = loadingHTML('Loading events');
  try {
    const events = await api('/api/events?status=upcoming');
    if (!events.length) {
      ticket.innerHTML = '<div class="ticket"><div class="ticket-empty">No upcoming events right now. Check back soon.</div></div>';
      featured.innerHTML = '<div class="empty">No upcoming events yet.</div>';
      return;
    }
    // The soonest event goes on the ticket.
    const e = events[0];
    const p = dateParts(e.event_date);
    const full = e.seats_left <= 0;
    ticket.innerHTML = `<div class="ticket">
      <div class="ticket-main">
        <span class="tag">Next up</span>
        <h2>${esc(e.title)}</h2>
        <ul class="ticket-info"><li>${formatTime(e.event_time)}</li><li>${esc(e.venue)}</li></ul>
        ${full ? '<span class="btn btn-primary" aria-disabled="true">Event full</span>'
               : `<a class="btn btn-primary" href="/register.html?event=${e.id}">Register</a>`}
      </div>
      <div class="ticket-stub"><span class="stub-mon">${p.mon}</span><span class="stub-day">${p.day}</span>
        <span class="stub-seats">${full ? 'Full' : e.seats_left + ' seats left'}</span></div>
    </div>`;
    featured.innerHTML = events.slice(0, 6).map(eventCard).join('');
  } catch (err) {
    ticket.innerHTML = '';
    featured.innerHTML = `<div class="alert alert-err">${esc(err.message)}</div>`;
  }
})();
