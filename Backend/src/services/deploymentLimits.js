const { createHash } = require('node:crypto');
const { isIP } = require('node:net');
const { CandidateProfileServiceError: ServiceError } = require('./candidateProfileService');

const digest = value => createHash('sha256').update(value).digest('hex');
const unavailable = () => new ServiceError('Service capacity is temporarily unavailable. Try again later.', 503);

function createDeploymentLimits(database) {
  const buckets = new Map();

  async function rpc(name, args) {
    try {
      const { data, error } = await database.rpc(name, args);
      if (!error && data != null) return data;
    } catch { /* Never expose provider details or fall back to per-instance limits. */ }
    throw unavailable();
  }

  async function consume(keys, limits) {
    if (database) {
      const seconds = await rpc('consume_request_budget', { p_keys: keys, p_limits: limits });
      if (!Number.isSafeInteger(seconds) || seconds < 0) throw unavailable();
      return seconds;
    }
    const now = Date.now();
    for (const [key, value] of buckets) if (value.until <= now) buckets.delete(key);
    const entries = keys.map(key => buckets.get(key) || { count: 0, until: now + 60000 });
    const blocked = entries.filter((entry, index) => entry.count >= limits[index]);
    if (blocked.length) return Math.ceil((Math.max(...blocked.map(entry => entry.until)) - now) / 1000);
    entries.forEach((entry, index) => { entry.count++; buckets.set(keys[index], entry); });
    return 0;
  }

  function middleware(kind, limits) {
    const qa = kind === 'qa';
    return async (req, res, next) => {
      if (!qa && req.method !== 'GET' && req.method !== 'HEAD') return next();
      try {
        // Only trust the platform IP header in a Vercel deployment.
        const ip = database ? req.get('x-real-ip') : req.ip;
        if (!isIP(ip)) throw unavailable();
        const keys = [kind + ':ip:' + digest(ip)];
        if (qa) keys.push('qa:token:' + digest(req.params.token || ''), 'qa:global');
        const seconds = await consume(keys, limits);
        if (seconds) return res.set('Retry-After', String(seconds)).status(429).json({
          error: qa ? 'Too many questions. Please try again later.' : 'Too many requests. Try again shortly.',
        });
      } catch {
        return res.status(503).json({ error: unavailable().message });
      }
      next();
    };
  }

  if (!database) return { middleware };

  async function acquire(kind, capacity, key = null) {
    const result = await rpc('claim_generation', {
      p_kind: kind, p_capacity: capacity, p_key: key && digest(key),
    });
    if (result === 'pending' && key) return null;
    if (result === 'cooldown') throw new ServiceError('Analytics extraction failed recently. Please retry in a minute.', 503);
    if (typeof result !== 'string' || !/^[a-f0-9-]{36}$/.test(result)) throw unavailable();
    return async (cooldown = false) => {
      // A crashed worker or failed release can only hold its slot until expiry.
      try { await rpc('finish_generation', { p_id: result, p_cooldown: cooldown }); }
      catch { /* A release failure must not hide a completed result. */ }
    };
  }

  return { middleware, acquire };
}

module.exports = { createDeploymentLimits };
