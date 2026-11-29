(async function () {
  const root = $('#detail');
  const id = Number(new URLSearchParams(location.search).get('id'));
  if (!id) { root.innerHTML = '<div class="empty"><h2>No event selected</h2><a class="btn btn-primary" href="/events.html">Browse events</a></div>'; return; }
  try {
    const e = await api('/api/events/' + id);
    document.title = e.title + ' | CampusEvents';
    const done = e.status === 'completed';
    const full = !done && e.seats_left <= 0;
    const pct = Math.min(100, Math.round((e.registered / e.capacity) * 100));
    const action = done ? '<span class="btn btn-primary btn-block" aria-disabled="true">This event has ended</span>'
      : full ? '<span class="btn btn-primary btn-block" aria-disabled="true">Event full</span>'
      : `<a class="btn btn-primary btn-block" href="/register.html?event=${e.id}">Register for this event</a>`;
    root.innerHTML = `
      <div class="page-head"><a href="/events.html">All events</a><h1 style="margin-top:.5rem">${esc(e.title)}</h1></div>
      <div class="detail-grid">
        <div><img class="detail-hero" src="${esc(e.image)}" alt="">
          <h2>About this event</h2><p class="prose">${esc(e.description)}</p></div>
        <aside class="card side-card">
          <ul class="facts">
            <li>${ICON.cal}<div>${formatDate(e.event_date)}<small>Date</small></div></li>
            <li>${ICON.clock}<div>${formatTime(e.event_time)}<small>Start time</small></div></li>
            <li>${ICON.pin}<div>${esc(e.venue)}<small>Venue</small></div></li>
            <li>${ICON.seat}<div>${done ? 'Registration closed' : full ? 'No seats left' : e.seats_left + ' of ' + e.capacity + ' seats left'}<small>Availability</small></div></li>
          </ul>
          <div class="seats" style="margin-bottom:1.25rem"><div class="bar"><i class="${full ? 'full' : pct >= 80 ? 'hot' : ''}" style="width:${pct}%"></i></div><span>${e.registered} registered</span></div>
          ${action}
        </aside>
      </div>`;
  } catch (err) {
    root.innerHTML = `<div class="empty"><h2>${esc(err.status === 404 ? 'Event not found' : 'Could not load event')}</h2><p>${esc(err.message)}</p><a class="btn btn-primary" href="/events.html">Browse events</a></div>`;
  }
})();
