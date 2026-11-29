// Public API used by the student pages. Mounted at /api
const express = require('express');
const q = require('../database/queries');
const { DEPARTMENTS, HttpError } = require('../database/util');
const { validateRegistration } = require('../database/validate');

const router = express.Router();

router.get('/meta', (req, res) => {
  res.json({ departments: DEPARTMENTS, years: [1, 2, 3, 4] });
});

router.get('/events', (req, res) => {
  const status = ['upcoming', 'completed', 'all'].includes(req.query.status) ? req.query.status : 'upcoming';
  const search = String(req.query.q || '').trim().slice(0, 60);
  res.json(q.listEvents({ status, q: search }));
});

router.get('/events/:id', (req, res) => {
  const event = q.getEvent(Number(req.params.id));
  if (!event) throw new HttpError(404, 'Event not found.');
  res.json(event);
});

router.post('/registrations', (req, res) => {
  const { value, errors } = validateRegistration(req.body);
  if (Object.keys(errors).length) {
    throw new HttpError(400, 'Please correct the highlighted fields.', errors);
  }
  const result = q.registerStudent(value);
  res.status(201).json(result);
});

router.get('/registrations/status/:code', (req, res) => {
  const code = String(req.params.code).trim().toUpperCase();
  if (!/^REG-\d{4}-[A-Z0-9]{6}$/.test(code)) {
    throw new HttpError(400, 'That does not look like a registration ID. It looks like REG-2026-AB12CD.');
  }
  const row = q.getStatus(code);
  if (!row) throw new HttpError(404, 'No registration found with that ID.');
  res.json(row);
});

module.exports = router;
