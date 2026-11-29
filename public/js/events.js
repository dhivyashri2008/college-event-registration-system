(function () {
  const grid = $('#eventGrid');
  let status = 'upcoming';
  let timer;

  async function load() {
    grid.innerHTML = loadingHTML('Loading events');
    try {
      const q = encodeURIComponent($('#search').value.trim());
      const events = await api(`/api/events?status=${status}&q=${q}`);
      grid.innerHTML = events.length
        ? events.map(eventCard).join('')
        : '<div class="empty" style="grid-column:1/-1">No events match. Try another tab or search term.</div>';
    } catch (err) {
      grid.innerHTML = `<div class="alert alert-err" style="grid-column:1/-1">${esc(err.message)}</div>`;
    }
  }

  $$('.tabs button').forEach((b) => b.addEventListener('click', () => {
    status = b.dataset.status;
    $$('.tabs button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    load();
  }));
  $('#search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 300); });
  load();
})();
