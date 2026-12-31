const { HttpError } = require('./http');

function text(value, label, { max = 255, min = 1, required = true } = {}) {
  if (value !== undefined && value !== null && typeof value !== 'string' && typeof value !== 'number') {
    throw new HttpError(400, `${label} is invalid`);
  }
  const clean = String(value ?? '').trim();
  if (!clean) {
    if (required) throw new HttpError(400, `${label} is required`);
    return null;
  }
  if (clean.length < min) throw new HttpError(400, `${label} must be at least ${min} characters`);
  if (clean.length > max) throw new HttpError(400, `${label} must be ${max} characters or fewer`);
  return clean;
}

function int(value, label, { min = 1, max = 2147483647 } = {}) {
  const number = Number(value);
  if (value === '' || value === null || !Number.isInteger(number) || number < min || number > max) {
    throw new HttpError(400, `${label} must be a whole number from ${min} to ${max}`);
  }
  return number;
}

function email(value) {
  const clean = text(value, 'Email', { max: 150 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new HttpError(400, 'Enter a valid email address');
  return clean;
}

function newPassword(value) {
  const password = typeof value === 'string' ? value : '';
  // bcrypt only reads the first 72 bytes
  if (password.length < 8 || Buffer.byteLength(password) > 72 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    throw new HttpError(400, 'Password must be 8 to 72 characters and include a letter and a number');
  }
  return password;
}

module.exports = { text, int, email, newPassword };
