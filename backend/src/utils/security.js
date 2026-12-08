const prisma = require('../db');

const UNSAFE_SCHEME_RE = /^\s*(javascript|data|vbscript|file):/i;
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

function cleanText(value, maxLen = 200) {
  return String(value || '')
    .replace(CONTROL_CHARS_RE, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function isSafeArtifact(value) {
  const s = String(value || '')
    .replace(CONTROL_CHARS_RE, '')
    .trim();
  if (!s || s.length > 300) return false;
  if (UNSAFE_SCHEME_RE.test(s)) return false;
  return true;
}

function getClientIp(req) {
  const fwd = req?.headers?.['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  return req?.ip || req?.socket?.remoteAddress || 'unknown';
}

async function logSecurityEvent({ eventType, actorId = null, actorEmail = null, req = null, details = '' }) {
  try {
    await prisma.securityEvent.create({
      data: {
        eventType: String(eventType),
        actorId: actorId ? String(actorId) : null,
        actorEmail: actorEmail ? String(actorEmail) : null,
        ip: req ? getClientIp(req) : '',
        path: req ? String(req.originalUrl || req.url || '') : '',
        details: cleanText(details, 400),
      },
    });
  } catch (err) {
    console.error('[SecurityEvent error]', err.message);
  }
}

module.exports = {
  cleanText,
  isSafeArtifact,
  getClientIp,
  logSecurityEvent,
};
