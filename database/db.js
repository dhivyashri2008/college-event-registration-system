// Opens the SQLite file and makes sure all tables exist.
const Database = require('better-sqlite3');
const fs = require('fs');
const path = require('path');

const dbFile = path.resolve(process.env.DB_PATH || path.join(__dirname, 'college_events.db'));
const db = new Database(dbFile);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON'); // enforce the relationships between tables
db.exec(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));

module.exports = db;
