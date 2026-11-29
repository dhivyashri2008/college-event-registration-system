// All database operations live here. Every query uses ? placeholders
// (parameterized SQL), so user input can never change the SQL itself.
const crypto = require('crypto');
const db = require('./db');
const { today, HttpError } = require('./util');

// ---------- Events ----------

const EVENT_SELECT = `
  SELECT e.*,
         (SELECT COUNT(*) FROM registrations r WHERE r.event_id = e.id) AS registered
  FROM events e`;

// Adds the calculated fields the frontend needs.
function decorate(e) {
  if (!e) return null;
  e.seats_left = Math.max(e.capacity - e.registered, 0);
  e.status = e.event_date < today() ? 'completed' : 'upcoming';
  return e;
}

function listEvents({ status = 'upcoming', q = '' } = {}) {
  const where = [];
  const params = [];
  if (status === 'upcoming') { where.push('e.event_date >= ?'); params.push(today()); }
  if (status === 'completed') { where.push('e.event_date < ?'); params.push(today()); }
  if (q) {
    where.push("(e.title LIKE ? ESCAPE '\\' OR e.venue LIKE ? ESCAPE '\\')");
    const like = likePattern(q);
    params.push(like, like);
  }
  const order = status === 'completed' ? 'e.event_date DESC' : 'e.event_date ASC, e.event_time ASC';
  const sql = `${EVENT_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${order}`;
  return db.prepare(sql).all(...params).map(decorate);
}

function getEvent(id) {
  return decorate(db.prepare(`${EVENT_SELECT} WHERE e.id = ?`).get(id));
}

function createEvent(v) {
  const info = db.prepare(
    `INSERT INTO events (title, description, event_date, event_time, venue, capacity, image)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(v.title, v.description, v.event_date, v.event_time, v.venue, v.capacity, v.image);
  return getEvent(info.lastInsertRowid);
}

function updateEvent(id, v) {
  const current = getEvent(id);
  if (!current) throw new HttpError(404, 'Event not found.');
  if (v.capacity < current.registered) {
    throw new HttpError(400, `Capacity cannot be lower than the ${current.registered} students already registered.`,
      { capacity: `Must be at least ${current.registered} (current registrations).` });
  }
  db.prepare(
    `UPDATE events SET title = ?, description = ?, event_date = ?, event_time = ?,
            venue = ?, capacity = ?, image = ? WHERE id = ?`
  ).run(v.title, v.description, v.event_date, v.event_time, v.venue, v.capacity, v.image, id);
  return getEvent(id);
}

function deleteEvent(id) {
  // ON DELETE CASCADE removes this event's registrations too.
  return db.prepare('DELETE FROM events WHERE id = ?').run(id).changes > 0;
}

// ---------- Registration ----------

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0, 1 (easy to read out loud)

function generateCode() {
  let s = '';
  for (const byte of crypto.randomBytes(6)) s += CODE_ALPHABET[byte % CODE_ALPHABET.length];
  return `REG-${new Date().getFullYear()}-${s}`;
}

// Everything happens inside one transaction, so two students can never
// grab the last seat at the same time.
const registerTx = db.transaction((v) => {
  const event = getEvent(v.event_id);
  if (!event) throw new HttpError(404, 'This event does not exist.');
  if (event.status === 'completed') {
    throw new HttpError(400, 'Registration is closed because this event has already taken place.');
  }

  const existing = db.prepare('SELECT id FROM students WHERE register_number = ?').get(v.register_number);
  let studentId;
  if (existing) {
    studentId = existing.id;
    const dup = db.prepare('SELECT reg_code FROM registrations WHERE student_id = ? AND event_id = ?')
      .get(studentId, v.event_id);
    if (dup) {
      throw new HttpError(409, `This register number is already registered for this event (ID ${dup.reg_code}).`,
        { register_number: 'Already registered for this event.' });
    }
  }

  if (event.seats_left <= 0) throw new HttpError(409, 'Sorry, this event is full.');

  if (existing) {
    db.prepare('UPDATE students SET name = ?, department = ?, year = ?, email = ?, mobile = ? WHERE id = ?')
      .run(v.name, v.department, v.year, v.email, v.mobile, studentId);
  } else {
    studentId = db.prepare(
      `INSERT INTO students (register_number, name, department, year, email, mobile)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(v.register_number, v.name, v.department, v.year, v.email, v.mobile).lastInsertRowid;
  }

  let code = generateCode();
  while (db.prepare('SELECT 1 FROM registrations WHERE reg_code = ?').get(code)) code = generateCode();
  db.prepare('INSERT INTO registrations (reg_code, student_id, event_id) VALUES (?, ?, ?)')
    .run(code, studentId, v.event_id);

  return { reg_code: code, event, name: v.name, register_number: v.register_number };
});

function registerStudent(v) {
  return registerTx.immediate(v);
}

const REG_SELECT = `
  SELECT r.id, r.reg_code, r.registered_at,
         s.name, s.register_number, s.department, s.year, s.email, s.mobile,
         e.id AS event_id, e.title AS event_title, e.event_date, e.event_time, e.venue
  FROM registrations r
  JOIN students s ON s.id = r.student_id
  JOIN events   e ON e.id = r.event_id`;

// Public status lookup. Contact details (email / mobile) are NOT returned.
function getStatus(code) {
  const row = db.prepare(`${REG_SELECT} WHERE r.reg_code = ?`).get(code);
  if (!row) return null;
  delete row.email; delete row.mobile; delete row.id;
  row.status = row.event_date < today() ? 'completed' : 'confirmed';
  return row;
}

// ---------- Admin: registrations ----------

function likePattern(text) {
  return '%' + text.replace(/[\\%_]/g, '\\$&') + '%';
}

function listRegistrations({ q, event_id, department, year } = {}) {
  const where = [];
  const params = [];
  if (q) {
    where.push("(s.name LIKE ? ESCAPE '\\' OR s.register_number LIKE ? ESCAPE '\\' OR r.reg_code LIKE ? ESCAPE '\\')");
    const like = likePattern(q);
    params.push(like, like, like);
  }
  if (event_id) { where.push('r.event_id = ?'); params.push(event_id); }
  if (department) { where.push('s.department = ?'); params.push(department); }
  if (year) { where.push('s.year = ?'); params.push(year); }
  const sql = `${REG_SELECT} ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY r.registered_at DESC, r.id DESC`;
  return db.prepare(sql).all(...params);
}

function getRegistration(id) {
  return db.prepare(`${REG_SELECT} WHERE r.id = ?`).get(id) || null;
}

function deleteRegistration(id) {
  return db.prepare('DELETE FROM registrations WHERE id = ?').run(id).changes > 0;
}

// ---------- Admin: dashboard ----------

function getStats() {
  const t = today();
  const one = (sql, ...p) => db.prepare(sql).get(...p).n;
  return {
    totalEvents: one('SELECT COUNT(*) AS n FROM events'),
    totalStudents: one('SELECT COUNT(DISTINCT student_id) AS n FROM registrations'),
    totalRegistrations: one('SELECT COUNT(*) AS n FROM registrations'),
    upcomingEvents: one('SELECT COUNT(*) AS n FROM events WHERE event_date >= ?', t),
    completedEvents: one('SELECT COUNT(*) AS n FROM events WHERE event_date < ?', t),
    upcoming: listEvents({ status: 'upcoming' }).slice(0, 6),
    recent: listRegistrations().slice(0, 6)
  };
}

module.exports = {
  listEvents, getEvent, createEvent, updateEvent, deleteEvent,
  registerStudent, getStatus,
  listRegistrations, getRegistration, deleteRegistration, getStats
};
