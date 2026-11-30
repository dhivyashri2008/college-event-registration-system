
// Admin API. Mounted at /api/admin. Everything except login needs a session.
const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database/db');
const q = require('../database/queries');
const { HttpError, today } = require('../database/util');
const { validateEvent } = require('../database/validate');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

// ----- Login (with a simple brute-force limit: 5 failures / 15 minutes per IP) -----
const failures = new Map();
const WINDOW_MS = 15 * 60 * 1000;

// A fake hash so unknown usernames take as long to reject as real ones.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 10);

router.post('/login', (req, res, next) => {
  const ip = req.ip;
  const rec = failures.get(ip);

  if (rec && Date.now() - rec.first < WINDOW_MS && rec.count >= 5) {
    return next(new HttpError(429, 'Too many failed attempts. Try again in a few minutes.'));
  }

  const username = String(req.body.username || '').trim();
  const password = String(req.body.password || '');

  const admin = db.prepare(
    'SELECT id, username, password_hash FROM admins WHERE username = ?'
  ).get(username);

  const ok = bcrypt.compareSync(
    password,
    admin ? admin.password_hash : DUMMY_HASH
  ) && admin;

  if (!ok) {
    const fresh = !rec || Date.now() - rec.first >= WINDOW_MS;

    failures.set(ip, {
      count: fresh ? 1 : rec.count + 1,
      first: fresh ? Date.now() : rec.first
    });

    return next(new HttpError(401, 'Incorrect username or password.'));
  }

  failures.delete(ip);

  // Regenerate session ID after login to prevent session fixation.
  req.session.regenerate((err) => {
    if (err) return next(err);

    req.session.adminId = admin.id;
    req.session.username = admin.username;

    // Explicitly save the session before sending the login response.
    req.session.save((saveErr) => {
      if (saveErr) return next(saveErr);

      res.json({ username: admin.username });
    });
  });
});

// ----- Logout -----
router.post('/logout', (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);

    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

// ----- Current admin -----
router.get('/me', requireAdmin, (req, res) => {
  res.json({ username: req.session.username });
});

// ----- Everything below needs a logged-in admin -----
router.use(requireAdmin);

router.get('/stats', (req, res) => {
  res.json(q.getStats());
});

// ----- Events -----
router.get('/events', (req, res) => {
  res.json(q.listEvents({ status: 'all' }));
});

router.post('/events', (req, res) => {
  const { value, errors } = validateEvent(req.body);

  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Please correct the highlighted fields.', errors);
  }

  res.status(201).json(q.createEvent(value));
});

router.put('/events/:id', (req, res) => {
  const { value, errors } = validateEvent(req.body);

  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Please correct the highlighted fields.', errors);
  }

  res.json(q.updateEvent(Number(req.params.id), value));
});

router.delete('/events/:id', (req, res) => {
  if (!q.deleteEvent(Number(req.params.id))) {
    throw new HttpError(404, 'Event not found.');
  }

  res.json({ ok: true });
});

// ----- Registrations -----
function filtersFrom(query) {
  const int = (v) =>
    Number.isInteger(Number(v)) && Number(v) > 0
      ? Number(v)
      : undefined;

  return {
    q: String(query.q || '').trim().slice(0, 60),
    event_id: int(query.event_id),
    department: String(query.department || '').trim().slice(0, 20) || undefined,
    year: int(query.year)
  };
}

router.get('/registrations', (req, res) => {
  res.json(q.listRegistrations(filtersFrom(req.query)));
});

// CSV export. Registered BEFORE '/registrations/:id'.
router.get('/registrations/export', (req, res) => {
  const rows = q.listRegistrations(filtersFrom(req.query));

  const header = [
    'Registration ID',
    'Registered At (UTC)',
    'Name',
    'Register Number',
    'Department',
    'Year',
    'Email',
    'Mobile',
    'Event',
    'Event Date'
  ];

  // Prevent spreadsheet formula injection.
  const cell = (v) => {
    let s = String(v ?? '');

    if (/^[=+\-@\t\r]/.test(s)) {
      s = "'" + s;
    }

    return '"' + s.replace(/"/g, '""') + '"';
  };

  const lines = [header.map(cell).join(',')];

  for (const r of rows) {
    lines.push([
      r.reg_code,
      r.registered_at,
      r.name,
      r.register_number,
      r.department,
      r.year,
      r.email,
      r.mobile,
      r.event_title,
      r.event_date
    ].map(cell).join(','));
  }

  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="registrations-${today()}.csv"`
  });

  res.send('\uFEFF' + lines.join('\r\n'));
});

router.get('/registrations/:id', (req, res) => {
  const row = q.getRegistration(Number(req.params.id));

  if (!row) {
    throw new HttpError(404, 'Registration not found.');
  }

  res.json(row);
});

router.delete('/registrations/:id', (req, res) => {
  if (!q.deleteRegistration(Number(req.params.id))) {
    throw new HttpError(404, 'Registration not found.');
  }

  res.json({ ok: true });
});

module.exports = router;
