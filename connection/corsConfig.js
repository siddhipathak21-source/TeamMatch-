const endpoints = require('./endpoints.json');

function getAllowedOrigins() {
  const raw = process.env.FRONTEND_ORIGIN || endpoints.defaults.frontendOrigin;
  const list = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  if (process.env.VERCEL_URL) {
    list.push(`https://${process.env.VERCEL_URL}`);
  }
  return list;
}

function buildCorsOptions() {
  const allowedOrigins = getAllowedOrigins();
  const allowVercelPreviews = process.env.ALLOW_VERCEL_PREVIEWS === 'true';

  return {
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (allowVercelPreviews && /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) {
        return callback(null, true);
      }
      return callback(Object.assign(new Error('Origin not allowed by CORS'), { status: 403 }));
    },
    credentials: true,
  };
}

function getSessionCookieName() {
  return endpoints.defaults.sessionCookieName || 'tm_token';
}

function getSessionCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  const crossSite = process.env.CROSS_ORIGIN_COOKIES === 'true' || Boolean(process.env.VERCEL);
  return {
    httpOnly: true,
    sameSite: crossSite && isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  };
}

module.exports = {
  endpoints,
  getAllowedOrigins,
  buildCorsOptions,
  getSessionCookieName,
  getSessionCookieOptions,
};
