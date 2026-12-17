const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { getRawUsers, writeJson } = require('../lib/dataStore');
const {
  hashPassword,
  verifyPassword,
  signToken,
  sanitizeUser,
  requireAuth,
} = require('../lib/auth');

function makeDefaultUserData({ id, email, name, role = 'user', city = '', hobbies = [] }) {
  return {
    id,
    email: email.toLowerCase().trim(),
    name: name.trim(),
    role,
    city,
    hobbies: Array.isArray(hobbies) ? hobbies : [],
    favCities: [],
    favPlaces: [],
    favEvents: [],
    attendingEvents: [],
    likedPool: [],
    savedRoutes: [],
    history: [],
    aiProfile: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

// İlk kurulumda .env'de ADMIN_EMAIL + ADMIN_PASSWORD varsa admin hesabını güvenle doğrula/ekle
function ensureEnvAdmin() {
  const envEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim();
  const envPass = process.env.ADMIN_PASSWORD;
  if (!envEmail || !envPass) return;

  const users = [...getRawUsers()];
  if (!users.some(u => u.email === envEmail)) {
    const admin = {
      ...makeDefaultUserData({
        id: `usr_${crypto.randomBytes(6).toString('hex')}`,
        email: envEmail,
        name: 'TravelSwipe Yönetici',
        role: 'admin',
      }),
      passwordHash: hashPassword(envPass),
    };
    users.push(admin);
    writeJson('users', users, { createBackup: false });
  }
}

// GET /api/auth/admin-status — Sistemde yönetici hesabı kurulu mu?
router.get('/admin-status', (req, res) => {
  ensureEnvAdmin();
  const users = getRawUsers();
  const hasAdmin = users.some(u => u.role === 'admin');
  res.json({ hasAdmin });
});

// POST /api/auth/setup-admin — Yalnızca sistemde hiç admin yoksa ilk yönetici hesabını oluşturur
router.post('/setup-admin', (req, res) => {
  ensureEnvAdmin();
  const users = [...getRawUsers()];
  if (users.some(u => u.role === 'admin')) {
    return res.status(409).json({ error: 'Sistemde zaten bir yönetici hesabı mevcut. Lütfen giriş yapın.' });
  }

  const { email, password, name = 'Yönetici' } = req.body || {};
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Geçerli bir e-posta adresi girin.' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Şifre en az 6 karakter olmalıdır.' });
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existingIdx = users.findIndex(u => u.email === normalizedEmail);
  let adminUser;

  if (existingIdx >= 0) {
    users[existingIdx] = {
      ...users[existingIdx],
      role: 'admin',
      passwordHash: hashPassword(password),
      updatedAt: new Date().toISOString(),
    };
    adminUser = users[existingIdx];
  } else {
    adminUser = {
      ...makeDefaultUserData({
        id: `usr_${crypto.randomBytes(6).toString('hex')}`,
        email: normalizedEmail,
        name,
        role: 'admin',
      }),
      passwordHash: hashPassword(password),
    };
    users.push(adminUser);
  }

  writeJson('users', users, { createBackup: false });
  const token = signToken({ sub: adminUser.id, role: adminUser.role });
  res.status(201).json({ token, user: sanitizeUser(adminUser) });
});

// POST /api/auth/register
router.post('/register', (req, res) => {
  const { email, password, name, city = '', hobbies = [] } = req.body || {};
  if (!name || String(name).trim().length < 2) {
    return res.status(400).json({ error: 'İsim en az 2 karakter olmalıdır.' });
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(400).json({ error: 'Geçerli bir e-posta adresi girin.' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Şifre en az 6 karakter olmalıdır.' });
  }

  const normalizedEmail = email.toLowerCase().trim();
  const users = [...getRawUsers()];
  if (users.some(u => u.email === normalizedEmail)) {
    return res.status(409).json({ error: 'Bu e-posta adresi zaten kayıtlı.' });
  }

  const newUser = {
    ...makeDefaultUserData({
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      email: normalizedEmail,
      name,
      role: 'user',
      city,
      hobbies,
    }),
    passwordHash: hashPassword(password),
  };

  users.push(newUser);
  writeJson('users', users, { createBackup: false });

  const token = signToken({ sub: newUser.id, role: newUser.role });
  res.status(201).json({ token, user: sanitizeUser(newUser) });
});

// POST /api/auth/login
router.post('/login', (req, res) => {
  ensureEnvAdmin();
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'E-posta ve şifre gereklidir.' });
  }

  const normalizedEmail = email.toLowerCase().trim();
  const users = getRawUsers();
  const user = users.find(u => u.email === normalizedEmail);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'E-posta veya şifre hatalı.' });
  }

  const token = signToken({ sub: user.id, role: user.role });
  res.json({ token, user: sanitizeUser(user) });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

module.exports = router;
