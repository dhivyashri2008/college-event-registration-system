// Run with:  npm test
// Tests the database rules (duplicates, capacity, CRUD, filters) on a temporary database.
const assert = require('assert');
const os = require('os');
const path = require('path');
const fs = require('fs');

process.env.DB_PATH = path.join(os.tmpdir(), `cers-test-${Date.now()}.db`);

const q = require('../database/queries');
const { seedEvents } = require('../database/seed');
const { validateRegistration, validateEvent } = require('../database/validate');
const { addDays } = require('../database/util');

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  PASS', name); }
  catch (e) { console.error('  FAIL', name, '\n      ', e.message); process.exitCode = 1; }
}
const student = (n, extra = {}) => ({
  name: 'Test Student', register_number: 'REG' + String(n).padStart(5, '0'), department: 'CSE',
  year: 2, email: `s${n}@college.edu`, mobile: '9876543210', event_id: 1, ...extra
});
const reg = (body) => {
  const { value, errors } = validateRegistration(body);
  assert.deepStrictEqual(errors, {});
  return q.registerStudent(value);
};

seedEvents();

test('seed data: 7 events, last one completed', () => {
  assert.strictEqual(q.listEvents({ status: 'all' }).length, 7);
  assert.strictEqual(q.listEvents({ status: 'completed' }).length, 1);
  assert.strictEqual(q.listEvents({ status: 'upcoming' }).length, 6);
});

test('1. student registers and gets a unique ID', () => {
  const a = reg(student(1));
  const b = reg(student(2));
  assert.match(a.reg_code, /^REG-\d{4}-[A-Z0-9]{6}$/);
  assert.notStrictEqual(a.reg_code, b.reg_code);
  assert.strictEqual(q.getEvent(1).registered, 2);
});

test('2. duplicate registration (same register number + event) is rejected', () => {
  assert.throws(() => reg(student(1)), (e) => e.status === 409 && /already registered/.test(e.message));
  assert.strictEqual(q.getEvent(1).registered, 2);
});

test('same student can register for a different event', () => {
  reg(student(1, { event_id: 2 }));
  assert.strictEqual(q.getEvent(2).registered, 1);
});

test('register number is case-insensitive', () => {
  assert.throws(() => reg(student(1, { register_number: 'reg00001' })), (e) => e.status === 409);
});

test('9. status lookup works and hides contact details', () => {
  const r = reg(student(3));
  const s = q.getStatus(r.reg_code);
  assert.strictEqual(s.status, 'confirmed');
  assert.strictEqual(s.register_number, 'REG00003');
  assert.strictEqual(s.email, undefined);
  assert.strictEqual(q.getStatus('REG-2026-ZZZZZZ'), null);
});

test('8. full event rejects extra registrations', () => {
  const ev = q.createEvent(validateEvent({
    title: 'Tiny Event', description: 'Only two seats available.', event_date: addDays(5),
    event_time: '10:00', venue: 'Room 1', capacity: 2, image: '/images/default.svg'
  }).value);
  reg(student(10, { event_id: ev.id }));
  reg(student(11, { event_id: ev.id }));
  assert.strictEqual(q.getEvent(ev.id).seats_left, 0);
  assert.throws(() => reg(student(12, { event_id: ev.id })), (e) => e.status === 409 && /full/i.test(e.message));
});

test('completed events reject registration', () => {
  assert.throws(() => reg(student(20, { event_id: 7 })), (e) => e.status === 400);
});

test('4/5. admin can add and update an event; capacity cannot drop below registrations', () => {
  const ev = q.createEvent(validateEvent({
    title: 'Robotics Meet', description: 'Build and race small robots.', event_date: addDays(9),
    event_time: '11:30', venue: 'Workshop', capacity: 10, image: '/images/expo.svg'
  }).value);
  reg(student(30, { event_id: ev.id }));
  reg(student(31, { event_id: ev.id }));
  const updated = q.updateEvent(ev.id, { ...ev, title: 'Robotics Championship', capacity: 15 });
  assert.strictEqual(updated.title, 'Robotics Championship');
  assert.strictEqual(updated.capacity, 15);
  assert.throws(() => q.updateEvent(ev.id, { ...ev, capacity: 1 }), (e) => e.status === 400);
});

test('6. admin can delete an event (its registrations go with it)', () => {
  const before = q.listRegistrations().length;
  const n = q.getEvent(1).registered;
  assert.ok(q.deleteEvent(1));
  assert.strictEqual(q.getEvent(1), null);
  assert.strictEqual(q.listRegistrations().length, before - n);
  assert.strictEqual(q.deleteEvent(1), false);
});

test('7. admin can list registrations; search and filters work', () => {
  assert.ok(q.listRegistrations().length > 0);
  assert.strictEqual(q.listRegistrations({ q: 'REG00031' }).length, 1);
  assert.ok(q.listRegistrations({ q: 'test student' }).length > 0);
  assert.strictEqual(q.listRegistrations({ department: 'ECE' }).length, 0);
  assert.strictEqual(q.listRegistrations({ year: 3 }).length, 0);
  const evId = q.listRegistrations({ q: 'REG00031' })[0].event_id;
  assert.ok(q.listRegistrations({ event_id: evId, department: 'CSE', year: 2 }).length >= 2);
  assert.strictEqual(q.listRegistrations({ q: '%' }).length, 0); // wildcard is escaped
});

test('SQL injection text is treated as plain data', () => {
  assert.strictEqual(q.listRegistrations({ q: "' OR 1=1 --" }).length, 0);
  assert.ok(q.listEvents({ q: "'; DROP TABLE events; --" }).length === 0);
  assert.ok(q.listEvents({ status: 'all' }).length > 0);
});

test('dashboard statistics come from real data', () => {
  const s = q.getStats();
  assert.strictEqual(s.totalEvents, q.listEvents({ status: 'all' }).length);
  assert.strictEqual(s.totalRegistrations, q.listRegistrations().length);
  assert.strictEqual(s.upcomingEvents + s.completedEvents, s.totalEvents);
});

test('validation rejects bad input', () => {
  const bad = validateRegistration({ name: '1', register_number: 'a b', department: 'XYZ', year: 9,
    email: 'nope', mobile: '123', event_id: 'x' }).errors;
  for (const f of ['name', 'register_number', 'department', 'year', 'email', 'mobile', 'event_id']) {
    assert.ok(bad[f], 'expected error for ' + f);
  }
  assert.ok(validateEvent({}).errors.title);
  assert.ok(validateEvent({ event_date: '2026-02-31' }).errors.event_date);
  assert.ok(validateEvent({ image: 'http://evil.com/x.png' }).errors.image);
});

console.log(`\n${passed} checks passed${process.exitCode ? ' (some FAILED)' : ''}`);
