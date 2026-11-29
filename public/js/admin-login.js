(async function () {
  // Already logged in? Go straight to the dashboard.
  try { await api('/api/admin/me'); location.replace('/admin'); return; } catch { /* not logged in */ }

  const form = $('#loginForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#loginAlert').innerHTML = '';
    const data = Object.fromEntries(new FormData(form));
    const problems = {};
    if (!data.username.trim()) problems.username = 'Enter your username.';
    if (!data.password) problems.password = 'Enter your password.';
    showFieldErrors(form, problems);
    if (Object.keys(problems).length) return;
    try {
      await withBusy($('#loginBtn'), () => api('/api/admin/login', { method: 'POST', body: data }));
      location.replace('/admin');
    } catch (err) {
      $('#loginAlert').innerHTML = `<div class="alert alert-err">${esc(err.message)}</div>`;
    }
  });
})();
