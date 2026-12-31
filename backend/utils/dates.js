const config = require('../config/env');

const DAY = 86400000;
const stamp = (iso) => Date.parse(`${iso}T00:00:00Z`);

// "Today" in the library's own timezone, as YYYY-MM-DD.
const today = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: config.timezone, year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

const addDays = (iso, days) => new Date(stamp(iso) + days * DAY).toISOString().slice(0, 10);
const daysBetween = (from, to) => Math.round((stamp(to) - stamp(from)) / DAY);

module.exports = { today, addDays, daysBetween };
