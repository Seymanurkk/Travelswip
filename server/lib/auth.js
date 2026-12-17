const crypto = require('crypto');

// Oturum imzalama anahtarı: env'den gelir, yoksa süreç içinde rastgele güvenli anahtar üretilir
const SESSION_SECRET =
  process.env.AUTH_SECRET ||
  crypto.createHash('sha256').update(`tswipe-local-${process.cwd()}`).digest('hex');

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 gün

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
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

function signToken(payload) {
  const body = {
    ...payload,
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(body)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function extractBearer(req) {
  const auth = req.headers.authorization || '';
  if (!auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

function requireUser(req, res, next) {
  const token = extractBearer(req);
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'user') {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Giriş yapmanız gerekiyor.' });
  }
  req.userSession = payload;
  next();
}

function requireAdmin(req, res, next) {
  const token = extractBearer(req);
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'admin') {
    return res.status(401).json({ error: 'ADMIN_UNAUTHORIZED', message: 'Yönetici yetkisi gerekiyor.' });
  }
  req.adminSession = payload;
  next();
}

module.exports = {
  hashPassword,
  verifyPassword,
  signToken,
  verifyToken,
  extractBearer,
  requireUser,
  requireAdmin,
};
