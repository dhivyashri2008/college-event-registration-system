require('dotenv').config();
const crypto = require('crypto');
const path = require('path');
const express = require('express');
const session = require('express-session');

const { seedEvents, seedAdmin } = require('./database/seed');
const { requireAdminPage } = require('./middleware/auth');
const { notFound, errorHandler } = require('./middleware/errorHandler');

seedEvents();
seedAdmin();

const app = express();
const PORT = process.env.PORT || 3000;

if (!process.env.SESSION_SECRET) {
  console.warn('WARNING: SESSION_SECRET is not set. Using a random one (admins are logged out on every restart).');
}

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src https://fonts.gstatic.com",
      "img-src 'self' data: https:",
      "frame-ancestors 'none'"
    ].join('; ')
  });
  next();
});

app.use(express.json({ limit: '50kb' }));
app.use(session({
  name: 'connect.sid',
  secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,                                  // JavaScript cannot read the cookie
    sameSite: 'lax',                                 // blocks cross-site form posts
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: 2 * 60 * 60 * 1000                       // 2 hours
  }
}));

// The admin dashboard page is NOT in /public, so it can only be reached after login.
const adminPage = (req, res) => res.sendFile(path.join(__dirname, 'private', 'admin-dashboard.html'));
app.get(['/admin', '/admin-dashboard.html'], requireAdminPage, adminPage);

app.use('/api/admin', require('./routes/admin'));
app.use('/api', require('./routes/public'));
app.use(express.static(path.join(__dirname, 'public')));

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`College Event Registration System running at http://localhost:${PORT}`);
  console.log(`Admin login:                             http://localhost:${PORT}/admin-login.html`);
});
