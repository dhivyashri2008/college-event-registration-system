// Protects admin routes. Login state is kept in the server-side session.
function requireAdmin(req, res, next) {
  if (req.session && req.session.adminId) return next();
  res.status(401).json({ error: 'Please log in as admin.' });
}

// Same check for pages: send the browser to the login page instead of JSON.
function requireAdminPage(req, res, next) {
  if (req.session && req.session.adminId) return next();
  res.redirect('/admin-login.html');
}

module.exports = { requireAdmin, requireAdminPage };
