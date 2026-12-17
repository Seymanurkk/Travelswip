const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { getRawUsers, writeJson } = require('../lib/dataStore');
const { requireAuth, sanitizeUser } = require('../lib/auth');

function updateUser(userId, mutator) {
  const users = [...getRawUsers()];
  const idx = users.findIndex(u => u.id === userId);
  if (idx < 0) return null;
  const updated = mutator({ ...users[idx] });
  updated.updatedAt = new Date().toISOString();
  users[idx] = updated;
  writeJson('users', users, { createBackup: false });
  return sanitizeUser(updated);
}

// GET /api/user/profile
router.get('/profile', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

// PUT /api/user/profile — Profil & ilgi alanları güncelleme
router.put('/profile', requireAuth, (req, res) => {
  const { name, city, hobbies, aiProfile } = req.body || {};
  const updated = updateUser(req.user.id, (u) => ({
    ...u,
    ...(typeof name === 'string' && name.trim() ? { name: name.trim() } : {}),
    ...(typeof city === 'string' ? { city: city.trim() } : {}),
    ...(Array.isArray(hobbies) ? { hobbies: [...new Set(hobbies)] } : {}),
    ...(aiProfile !== undefined ? { aiProfile } : {}),
  }));
  res.json({ user: updated });
});

// POST /api/user/sync — Misafir (localStorage) verilerini giriş yapınca hesapla birleştirir
router.post('/sync', requireAuth, (req, res) => {
  const {
    favCities = [],
    favPlaces = [],
    favEvents = [],
    attendingEvents = [],
    likedPool = [],
    savedRoutes = [],
    history = [],
    hobbies = [],
    city = '',
  } = req.body || {};

  const mergeUnique = (a = [], b = []) => [...new Set([...a, ...b])];

  const updated = updateUser(req.user.id, (u) => {
    const existingRouteIds = new Set((u.savedRoutes || []).map(r => r.id));
    const mergedRoutes = [
      ...(u.savedRoutes || []),
      ...(Array.isArray(savedRoutes) ? savedRoutes.filter(r => r?.id && !existingRouteIds.has(r.id)) : []),
    ];

    const histMap = new Map();
    for (const h of [...(history || []), ...(u.history || [])]) {
      if (h?.id && !histMap.has(`${h.type || 'place'}:${h.id}`)) {
        histMap.set(`${h.type || 'place'}:${h.id}`, h);
      }
    }

    return {
      ...u,
      city: u.city || city || '',
      hobbies: mergeUnique(u.hobbies, hobbies),
      favCities: mergeUnique(u.favCities, favCities),
      favPlaces: mergeUnique(u.favPlaces, favPlaces),
      favEvents: mergeUnique(u.favEvents, favEvents),
      attendingEvents: mergeUnique(u.attendingEvents, attendingEvents),
      likedPool: mergeUnique(u.likedPool, likedPool),
      savedRoutes: mergedRoutes.slice(0, 50),
      history: [...histMap.values()].slice(0, 40),
    };
  });

  res.json({ user: updated });
});

// POST /api/user/favorites/toggle — city | place | event | attending | pool
router.post('/favorites/toggle', requireAuth, (req, res) => {
  const { kind, id } = req.body || {};
  const fieldMap = {
    city: 'favCities',
    place: 'favPlaces',
    event: 'favEvents',
    attending: 'attendingEvents',
    pool: 'likedPool',
  };
  const field = fieldMap[kind];
  if (!field || id === undefined || id === null) {
    return res.status(400).json({ error: 'Geçersiz favori tipi veya ID.' });
  }

  const updated = updateUser(req.user.id, (u) => {
    const list = Array.isArray(u[field]) ? [...u[field]] : [];
    const strId = String(id);
    const exists = list.some(x => String(x) === strId);
    const next = exists ? list.filter(x => String(x) !== strId) : [id, ...list];
    return { ...u, [field]: next };
  });

  res.json({ user: updated });
});

// POST /api/user/history — Keşif geçmişine kayıt
router.post('/history', requireAuth, (req, res) => {
  const { id, type = 'place', name, cityId, cityName, image, category } = req.body || {};
  if (!id || !name) return res.status(400).json({ error: 'id ve name gereklidir.' });

  const entry = {
    id,
    type,
    name,
    cityId,
    cityName,
    image,
    category,
    visitedAt: new Date().toISOString(),
  };

  const updated = updateUser(req.user.id, (u) => {
    const filtered = (u.history || []).filter(h => !(String(h.id) === String(id) && h.type === type));
    return { ...u, history: [entry, ...filtered].slice(0, 40) };
  });

  res.json({ user: updated });
});

// GET /api/user/routes
router.get('/routes', requireAuth, (req, res) => {
  res.json({ routes: req.user.savedRoutes || [] });
});

// POST /api/user/routes — Rota kaydet
router.post('/routes', requireAuth, (req, res) => {
  const payload = req.body || {};
  if (!payload.cityId || !Array.isArray(payload.stops) || payload.stops.length === 0) {
    return res.status(400).json({ error: 'Geçerli şehir ve durak listesi gereklidir.' });
  }

  const newRoute = {
    id: payload.id || `rt_${crypto.randomBytes(6).toString('hex')}`,
    title: payload.title || `${payload.cityName || payload.cityId} Gezi Rotası`,
    cityId: payload.cityId,
    cityName: payload.cityName || payload.cityId,
    mode: payload.mode || 'walking',
    totalDays: payload.totalDays || 1,
    totalDistance: payload.totalDistance || 0,
    totalDuration: payload.totalDuration || 0,
    totalBudget: payload.totalBudget || { adult: 0, student: 0, tourist: 0 },
    googleMapsUrl: payload.googleMapsUrl || null,
    stops: payload.stops,
    days: payload.days || [],
    completed: false,
    completedAt: null,
    createdAt: new Date().toISOString(),
  };

  const updated = updateUser(req.user.id, (u) => {
    const existing = (u.savedRoutes || []).filter(r => r.id !== newRoute.id);
    return { ...u, savedRoutes: [newRoute, ...existing].slice(0, 50) };
  });

  res.status(201).json({ route: newRoute, user: updated });
});

// PATCH /api/user/routes/:id — Tamamlandı işaretle / başlık güncelle
router.patch('/routes/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const { completed, title } = req.body || {};
  const updated = updateUser(req.user.id, (u) => ({
    ...u,
    savedRoutes: (u.savedRoutes || []).map(r => {
      if (r.id !== id) return r;
      return {
        ...r,
        ...(typeof title === 'string' && title.trim() ? { title: title.trim() } : {}),
        ...(typeof completed === 'boolean'
          ? { completed, completedAt: completed ? new Date().toISOString() : null }
          : {}),
      };
    }),
  }));
  res.json({ user: updated });
});

// DELETE /api/user/routes/:id
router.delete('/routes/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const updated = updateUser(req.user.id, (u) => ({
    ...u,
    savedRoutes: (u.savedRoutes || []).filter(r => r.id !== id),
  }));
  res.json({ user: updated });
});

module.exports = router;
