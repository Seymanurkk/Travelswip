const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { getUsers, saveUsers } = require('../lib/dataStore');
const { hashPassword, verifyPassword, signToken, requireUser } = require('../lib/auth');

function sanitizeUser(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    city: u.city || '',
    hobbies: u.hobbies || [],
    favCities: u.favCities || [],
    favPlaces: u.favPlaces || [],
    favEvents: u.favEvents || [],
    savedRoutes: u.savedRoutes || [],
    completedTrips: u.completedTrips || [],
    recentPlaces: u.recentPlaces || [],
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  };
}

// POST /api/user/register
router.post('/register', (req, res) => {
  const { name, email, password, city = '', initialData = {} } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();

  if (!cleanName || cleanName.length < 2) {
    return res.status(400).json({ error: 'INVALID_NAME', message: 'Lütfen geçerli bir ad girin.' });
  }
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return res.status(400).json({ error: 'INVALID_EMAIL', message: 'Geçerli bir e-posta adresi girin.' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'WEAK_PASSWORD', message: 'Şifre en az 6 karakter olmalıdır.' });
  }

  const users = getUsers();
  if (users.some((u) => u.email === cleanEmail)) {
    return res.status(409).json({ error: 'EMAIL_EXISTS', message: 'Bu e-posta adresi zaten kayıtlı.' });
  }

  const now = new Date().toISOString();
  const user = {
    id: crypto.randomUUID(),
    name: cleanName,
    email: cleanEmail,
    passwordHash: hashPassword(password),
    city: String(city || '').trim(),
    hobbies: Array.isArray(initialData.hobbies) ? initialData.hobbies : [],
    favCities: Array.isArray(initialData.favCities) ? initialData.favCities : [],
    favPlaces: Array.isArray(initialData.favPlaces) ? initialData.favPlaces : [],
    favEvents: Array.isArray(initialData.favEvents) ? initialData.favEvents : [],
    savedRoutes: Array.isArray(initialData.savedRoutes) ? initialData.savedRoutes : [],
    completedTrips: Array.isArray(initialData.completedTrips) ? initialData.completedTrips : [],
    recentPlaces: Array.isArray(initialData.recentPlaces) ? initialData.recentPlaces : [],
    createdAt: now,
    updatedAt: now,
  };

  users.push(user);
  saveUsers(users);

  const token = signToken({ role: 'user', userId: user.id, email: user.email });
  res.status(201).json({ token, user: sanitizeUser(user) });
});

// POST /api/user/login
router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const users = getUsers();
  const user = users.find((u) => u.email === cleanEmail);

  if (!user || !verifyPassword(password || '', user.passwordHash)) {
    return res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'E-posta veya şifre hatalı.' });
  }

  const token = signToken({ role: 'user', userId: user.id, email: user.email });
  res.json({ token, user: sanitizeUser(user) });
});

// GET /api/user/me
router.get('/me', requireUser, (req, res) => {
  const users = getUsers();
  const user = users.find((u) => u.id === req.userSession.userId);
  if (!user) {
    return res.status(404).json({ error: 'USER_NOT_FOUND', message: 'Kullanıcı bulunamadı.' });
  }
  res.json({ user: sanitizeUser(user) });
});

// PUT /api/user/profile — Profil + favori/rota/geçmiş senkronizasyonu
router.put('/profile', requireUser, (req, res) => {
  const users = getUsers();
  const idx = users.findIndex((u) => u.id === req.userSession.userId);
  if (idx === -1) {
    return res.status(404).json({ error: 'USER_NOT_FOUND', message: 'Kullanıcı bulunamadı.' });
  }

  const patch = req.body || {};
  const allowedArrays = [
    'hobbies',
    'favCities',
    'favPlaces',
    'favEvents',
    'savedRoutes',
    'completedTrips',
    'recentPlaces',
  ];

  const current = users[idx];
  const updated = {
    ...current,
    name: typeof patch.name === 'string' && patch.name.trim() ? patch.name.trim() : current.name,
    city: typeof patch.city === 'string' ? patch.city.trim() : current.city,
    updatedAt: new Date().toISOString(),
  };

  for (const key of allowedArrays) {
    if (Array.isArray(patch[key])) {
      updated[key] = patch[key];
    }
  }

  users[idx] = updated;
  saveUsers(users);
  res.json({ user: sanitizeUser(updated) });
});

module.exports = router;
