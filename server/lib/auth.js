// Güvenli şifre hashleme (scrypt) ve HMAC-SHA256 imzalı token (JWT uyumlu) doğrulama katmanı.
// Harici güvensiz bağımlılık gerektirmez; Node.js yerleşik crypto modülünü kullanır.

const crypto = require('crypto');
const { getRawUsers } = require('./dataStore');

const AUTH_SECRET = process.env.AUTH_SECRET || crypto
  .createHash('sha256')
  .update(`travelswipe-local-dev-${process.cwd()}`)
  .digest('hex');

if (!process.env.AUTH_SECRET) {
  console.warn('[Auth] AUTH_SECRET .env içinde tanımlı değil — yerel geliştirme anahtarı kullanılıyor.');
}

const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 14; // 14 gün

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function base64UrlEncode(input) {
  return Buffer.from(typeof input === 'string' ? input : JSON.stringify(input))
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(str) {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  return Buffer.from(b64, 'base64').toString('utf8');
}

function signToken(payload) {
  const header = base64UrlEncode({ alg: 'HS256', typ: 'JWT' });
  const now = Math.floor(Date.now() / 1000);
  const body = base64UrlEncode({
    ...payload,
    iat: now,
    exp: now + TOKEN_TTL_SECONDS,
  });
  const sig = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto
    .createHmac('sha256', AUTH_SECRET)
    .update(`${header}.${body}`)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(body));
    if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearer(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim();
}

function sanitizeUser(u) {
  if (!u) return null;
  const { passwordHash, ...safe } = u;
  return safe;
}

function requireAuth(req, res, next) {
  const token = extractBearer(req);
  const payload = verifyToken(token);
  if (!payload?.sub) {
    return res.status(401).json({ error: 'Oturum gerekli. Lütfen giriş yapın.' });
  }
  const users = getRawUsers();
  const user = users.find(u => u.id === payload.sub);
  if (!user) {
    return res.status(401).json({ error: 'Geçersiz oturum.' });
  }
  req.user = user;
  next();
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, () => {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ error: 'Bu işlem için yönetici (admin) yetkisi gereklidir.' });
    }
    next();
  });
}

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  sanitizeUser,
  requireAuth,
  requireAdmin,
};
