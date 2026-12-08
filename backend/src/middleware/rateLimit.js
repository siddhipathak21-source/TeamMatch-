const { getClientIp, logSecurityEvent } = require('../utils/security');

function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 15, label = 'auth' } = {}) {
  const buckets = new Map();

  return async function rateLimitMiddleware(req, res, next) {
    const ip = getClientIp(req);
    const now = Date.now();
    const entry = buckets.get(ip);

    if (!entry || now > entry.resetAt) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count += 1;
    if (entry.count > max) {
      await logSecurityEvent({
        eventType: 'rate_limit_exceeded',
        req,
        details: `Rate limit exceeded for ${label}`,
      });
      return res.status(429).json({
        error: 'Too many attempts. Please wait a few minutes and try again.',
      });
    }

    return next();
  };
}

module.exports = { createRateLimiter };
