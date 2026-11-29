PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS admins (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  username      TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  event_date  TEXT NOT NULL,                      -- YYYY-MM-DD
  event_time  TEXT NOT NULL,                      -- HH:MM (24 hour)
  venue       TEXT NOT NULL,
  capacity    INTEGER NOT NULL CHECK (capacity > 0),
  image       TEXT NOT NULL DEFAULT '/images/default.svg',
  created_at  TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS students (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  register_number TEXT NOT NULL UNIQUE,
  name            TEXT NOT NULL,
  department      TEXT NOT NULL,
  year            INTEGER NOT NULL CHECK (year BETWEEN 1 AND 4),
  email           TEXT NOT NULL,
  mobile          TEXT NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

-- One row = one student registered for one event.
-- UNIQUE(student_id, event_id) is what blocks duplicate registrations.
CREATE TABLE IF NOT EXISTS registrations (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  reg_code      TEXT NOT NULL UNIQUE,
  student_id    INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  event_id      INTEGER NOT NULL REFERENCES events(id)   ON DELETE CASCADE,
  registered_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (student_id, event_id)
);

CREATE INDEX IF NOT EXISTS idx_registrations_event   ON registrations(event_id);
CREATE INDEX IF NOT EXISTS idx_registrations_student ON registrations(student_id);
