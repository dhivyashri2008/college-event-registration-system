// Fills an empty database with sample events and the first admin account.
const db = require('./db');
const { addDays } = require('./util');

function seedEvents() {
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM events').get();
  if (n > 0) return false;

  // Dates are relative to today so the demo always has upcoming events.
  const events = [
    ['National Level Technical Symposium',
     'A two-track symposium with paper presentations, technical quizzes and a debugging challenge. Teams from colleges across the state compete for cash prizes, and every participant receives a certificate.',
     addDays(12), '09:00', 'Main Auditorium', 300, '/images/symposium.svg'],
    ['Web Development Workshop',
     'A hands-on, full-day workshop that takes you from HTML and CSS to a working Node.js and Express app. Bring your laptop; starter files and lunch are provided.',
     addDays(18), '10:00', 'Computer Lab 3, IT Block', 60, '/images/webdev.svg'],
    ['AI and Machine Learning Seminar',
     'Industry speakers explain how machine learning models are built, tested and deployed, followed by a live demo and an open question round. Suitable for beginners.',
     addDays(25), '14:00', 'Seminar Hall A', 120, '/images/ai.svg'],
    ['Coding Competition',
     'A three-hour individual contest with algorithm and problem-solving questions in three difficulty levels. Any language is allowed. Top three scorers win prizes.',
     addDays(32), '10:30', 'Computer Lab 1 & 2', 80, '/images/coding.svg'],
    ['Cultural Fest',
     'Two days of dance, music, drama and fine arts, with performances from every department and a closing concert on the lawn. Open to all students.',
     addDays(45), '16:00', 'Open Air Theatre', 500, '/images/cultural.svg'],
    ['Project Expo',
     'Final-year and mini-project teams showcase working prototypes to faculty and industry judges. Visitors can register to attend and vote for the People\'s Choice award.',
     addDays(58), '09:30', 'Exhibition Hall, Civil Block', 200, '/images/expo.svg'],
    ['Freshers Orientation',
     'A welcome session for first-year students covering campus facilities, clubs, academic rules and how to get involved in college events.',
     addDays(-14), '10:00', 'Main Auditorium', 250, '/images/default.svg']
  ];

  const insert = db.prepare(
    `INSERT INTO events (title, description, event_date, event_time, venue, capacity, image)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  db.transaction(() => events.forEach((e) => insert.run(...e)))();
  return true;
}

function seedAdmin() {
  const bcrypt = require('bcryptjs');

  const username = process.env.ADMIN_USERNAME || 'admin';
  const password = process.env.ADMIN_PASSWORD;

  if (!password) {
    throw new Error('ADMIN_PASSWORD environment variable is required.');
  }

  const passwordHash = bcrypt.hashSync(password, 10);

  const existing = db.prepare(
    'SELECT id FROM admins WHERE username = ?'
  ).get(username);

  if (existing) {
    db.prepare(
      'UPDATE admins SET password_hash = ? WHERE id = ?'
    ).run(passwordHash, existing.id);

    console.log(`Admin password updated: "${username}"`);
  } else {
    const firstAdmin = db.prepare(
      'SELECT id FROM admins ORDER BY id LIMIT 1'
    ).get();

    if (firstAdmin) {
      db.prepare(
        'UPDATE admins SET username = ?, password_hash = ? WHERE id = ?'
      ).run(username, passwordHash, firstAdmin.id);
    } else {
      db.prepare(
        'INSERT INTO admins (username, password_hash) VALUES (?, ?)'
      ).run(username, passwordHash);
    }

    console.log(`Admin account initialized: "${username}"`);
  }
}

module.exports = { seedEvents, seedAdmin };
