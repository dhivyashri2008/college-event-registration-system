// Small helpers shared by the database layer and the routes.

const DEPARTMENTS = [
  { code: 'CSE',   label: 'Computer Science & Engineering' },
  { code: 'IT',    label: 'Information Technology' },
  { code: 'AI&DS', label: 'Artificial Intelligence & Data Science' },
  { code: 'ECE',   label: 'Electronics & Communication' },
  { code: 'EEE',   label: 'Electrical & Electronics' },
  { code: 'MECH',  label: 'Mechanical Engineering' },
  { code: 'CIVIL', label: 'Civil Engineering' },
  { code: 'MBA',   label: 'Business Administration' },
  { code: 'MCA',   label: 'Computer Applications' },
  { code: 'OTHER', label: 'Other' }
];

// Today's date as YYYY-MM-DD in the server's local time.
function today() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function addDays(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// An Error that carries an HTTP status code (and optional per-field messages).
class HttpError extends Error {
  constructor(status, message, fields) {
    super(message);
    this.status = status;
    this.fields = fields || undefined;
  }
}

module.exports = { DEPARTMENTS, today, addDays, HttpError };
