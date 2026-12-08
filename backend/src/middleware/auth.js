const jwt = require('jsonwebtoken');
const prisma = require('../db');
const { logSecurityEvent } = require('../utils/security');
const { getSessionCookieName } = require('../../../connection/corsConfig');

const DEV_FALLBACK_SECRET = 'teammatch-local-dev-jwt-secret-change-in-prod';
const JWT_SECRET =
  process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : DEV_FALLBACK_SECRET);
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

if (
  process.env.NODE_ENV === 'production' &&
  (!JWT_SECRET || JWT_SECRET === DEV_FALLBACK_SECRET || JWT_SECRET.length < 32)
) {
  throw new Error('Fatal: A strong JWT_SECRET (32+ chars) must be set in production.');
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function extractToken(req) {
  const cookieName = getSessionCookieName();
  if (req.cookies && req.cookies[cookieName]) {
    return req.cookies[cookieName];
  }
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

async function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    await logSecurityEvent({
      eventType: 'unauthorized_access',
      req,
      details: 'Missing authentication token',
    });
    return res.status(401).json({ error: 'Authentication required' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const dbUser = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, role: true, emailVerified: true },
    });
    if (!dbUser) {
      await logSecurityEvent({
        eventType: 'unauthorized_access',
        req,
        details: 'Token references non-existent user',
      });
      return res.status(401).json({ error: 'Invalid session' });
    }
    // Always trust the authoritative database role, never stale client claims
    req.auth = {
      userId: dbUser.id,
      email: dbUser.email,
      role: dbUser.role,
      emailVerified: dbUser.emailVerified,
    };
    return next();
  } catch {
    await logSecurityEvent({
      eventType: 'unauthorized_access',
      req,
      details: 'Invalid or expired JWT',
    });
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

function requireRole(...allowedRoles) {
  return async function roleGuard(req, res, next) {
    if (!req.auth || !allowedRoles.includes(req.auth.role)) {
      await logSecurityEvent({
        eventType: 'forbidden_role_attempt',
        actorId: req.auth?.userId,
        actorEmail: req.auth?.email,
        req,
        details: `Role '${req.auth?.role || 'guest'}' attempted access requiring [${allowedRoles.join(', ')}]`,
      });
      return res.status(403).json({ error: 'Forbidden: insufficient permissions' });
    }
    return next();
  };
}

module.exports = {
  signToken,
  requireAuth,
  requireRole,
};
