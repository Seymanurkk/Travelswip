const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const store = require('../lib/dataStore');

// Admin token comes from server/.env (ADMIN_TOKEN).
// In local development, if unset, we generate an ephemeral warning or require configuration.
function getExpectedToken() {
  return process.env.ADMIN_TOKEN || 'travelswipe-admin-local';
}

function isTokenConfigured() {
  return Boolean(process.env.ADMIN_TOKEN);
}

function safeEqual(a, b) {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function requireAdmin(req, res, next) {
  const header = req.headers.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const token = bearer || req.headers['x-admin-token'] || '';
  if (!token || !safeEqual(token, getExpectedToken())) {
    return res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Geçersiz veya eksik yönetici anahtarı.',
    });
  }
  next();
}

// POST /api/admin/login — Verify admin token
router.post('/login', (req, res) => {
  const { token } = req.body || {};
  if (!token || !safeEqual(token, getExpectedToken())) {
    return res.status(401).json({ error: 'UNAUTHORIZED', message: 'Yönetici anahtarı hatalı.' });
  }
  res.json({
    ok: true,
    usingDefaultDevToken: !isTokenConfigured(),
  });
});

// All routes below require admin auth
router.use(requireAdmin);

// GET /api/admin/coverage
router.get('/coverage', (req, res) => {
  res.json({
    ...store.getCoverageReport(),
    usingDefaultDevToken: !isTokenConfigured(),
  });
});

// GET /api/admin/cities
router.get('/cities', (req, res) => {
  res.json(store.getCities());
});

// POST /api/admin/cities
router.post('/cities', (req, res) => {
  try {
    const city = store.addCity(req.body || {});
    res.status(201).json(city);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// GET /api/admin/places
router.get('/places', (req, res) => {
  const { cityId, status, missingImage } = req.query;
  let list = store.getPlaces(cityId ? { cityId } : {});
  if (status === 'verified') list = list.filter(p => p.verificationStatus === 'verified');
  if (status === 'needs_verification') list = list.filter(p => p.verificationStatus !== 'verified');
  if (missingImage === '1' || missingImage === 'true') list = list.filter(p => !p.image);
  res.json({ places: list, total: list.length });
});

// POST /api/admin/places
router.post('/places', (req, res) => {
  try {
    const created = store.addPlace(req.body || {});
    res.status(201).json(created);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// PATCH /api/admin/places/:id
router.patch('/places/:id', (req, res) => {
  try {
    const updated = store.updatePlace(req.params.id, req.body || {});
    res.json(updated);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// GET /api/admin/events
router.get('/events', (req, res) => {
  const { cityId, includePast = '1' } = req.query;
  let list = store.getEvents({ cityId: cityId || undefined, includeUnpublished: true });
  if (includePast !== '1' && includePast !== 'true') {
    list = list.filter(e => !e.isPast);
  }
  res.json({ events: list, total: list.length });
});

// POST /api/admin/events
router.post('/events', (req, res) => {
  try {
    const created = store.addEvent(req.body || {});
    res.status(201).json(created);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// PATCH /api/admin/events/:id
router.patch('/events/:id', (req, res) => {
  try {
    const updated = store.updateEvent(req.params.id, req.body || {});
    res.json(updated);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

module.exports = router;
