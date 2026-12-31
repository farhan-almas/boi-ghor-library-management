// Small in-memory limiter (one server instance). Attempts are counted when they arrive,
// so a burst of parallel guesses cannot slip past, and successful ones are refunded.
const counters = [];

function createCounter({ windowMs = 15 * 60 * 1000, max }) {
  const hits = new Map();
  const live = (key) => {
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
    }
    return entry;
  };
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key);
  }, windowMs).unref();

  const counter = {
    take(key) {
      const entry = live(key);
      if (entry.count >= max) return false;
      entry.count += 1;
      return true;
    },
    refund(key) {
      const entry = live(key);
      entry.count = Math.max(0, entry.count - 1);
    },
    clear: () => hits.clear(),
  };
  counters.push(counter);
  return counter;
}

const TOO_MANY = 'Too many attempts. Please wait 15 minutes and try again.';

function limit({ windowMs, max, key = (req) => req.ip, failuresOnly = false }) {
  const counter = createCounter({ windowMs, max });
  return (req, res, next) => {
    const id = key(req);
    if (!counter.take(id)) return res.status(429).json({ error: TOO_MANY });
    if (failuresOnly) res.on('finish', () => { if (res.statusCode < 400) counter.refund(id); });
    next();
  };
}

const resetLimiters = () => counters.forEach((c) => c.clear());

module.exports = { createCounter, limit, resetLimiters, TOO_MANY };
