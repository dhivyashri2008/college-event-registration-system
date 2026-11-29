// Server-side validation. The browser also validates, but this is the real check.
const { DEPARTMENTS } = require('./util');

const str = (v) => (typeof v === 'string' ? v.trim() : '');

function validRealDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !isNaN(d) && d.toISOString().slice(0, 10) === s;
}

function validateRegistration(body = {}) {
  const errors = {};
  const value = {};

  value.name = str(body.name).replace(/\s+/g, ' ');
  if (!/^[A-Za-z][A-Za-z .'-]{1,59}$/.test(value.name)) {
    errors.name = 'Enter your full name (letters only, 2-60 characters).';
  }

  value.register_number = str(body.register_number).toUpperCase();
  if (!/^[A-Z0-9]{5,20}$/.test(value.register_number)) {
    errors.register_number = 'Register number must be 5-20 letters or digits, no spaces.';
  }

  value.department = str(body.department);
  if (!DEPARTMENTS.some((d) => d.code === value.department)) {
    errors.department = 'Choose your department from the list.';
  }

  value.year = Number(body.year);
  if (!Number.isInteger(value.year) || value.year < 1 || value.year > 4) {
    errors.year = 'Choose your year of study (1 to 4).';
  }

  value.email = str(body.email).toLowerCase();
  if (value.email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.email)) {
    errors.email = 'Enter a valid email address.';
  }

  value.mobile = str(body.mobile).replace(/[\s-]/g, '').replace(/^(\+91|0)/, '');
  if (!/^[6-9]\d{9}$/.test(value.mobile)) {
    errors.mobile = 'Enter a valid 10-digit mobile number.';
  }

  value.event_id = Number(body.event_id);
  if (!Number.isInteger(value.event_id) || value.event_id < 1) {
    errors.event_id = 'Choose an event.';
  }

  return { value, errors };
}

function validateEvent(body = {}) {
  const errors = {};
  const value = {};

  value.title = str(body.title);
  if (value.title.length < 3 || value.title.length > 100) errors.title = 'Title must be 3-100 characters.';

  value.description = str(body.description);
  if (value.description.length < 10 || value.description.length > 2000) {
    errors.description = 'Description must be 10-2000 characters.';
  }

  value.event_date = str(body.event_date);
  if (!validRealDate(value.event_date)) errors.event_date = 'Choose a valid date.';

  value.event_time = str(body.event_time);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value.event_time)) errors.event_time = 'Choose a valid time.';

  value.venue = str(body.venue);
  if (value.venue.length < 2 || value.venue.length > 100) errors.venue = 'Venue must be 2-100 characters.';

  value.capacity = Number(body.capacity);
  if (!Number.isInteger(value.capacity) || value.capacity < 1 || value.capacity > 10000) {
    errors.capacity = 'Capacity must be a whole number from 1 to 10000.';
  }

  value.image = str(body.image) || '/images/default.svg';
  if (!/^\/images\/[\w-]+\.(svg|png|jpe?g|webp)$/i.test(value.image)) {
    errors.image = 'Choose one of the available images.';
  }

  return { value, errors };
}

module.exports = { validateRegistration, validateEvent };
