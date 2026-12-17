const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { requireAdmin } = require('../lib/auth');
const {
  getRawCities,
  getRawPlaces,
  getRawEvents,
  writeJson,
  getCoverageReport,
  normalizePlace,
  normalizeEvent,
  getCityMap,
} = require('../lib/dataStore');
const { getEventSystemStatus, syncExternalEventFeeds } = require('../lib/eventSync');

// Tüm admin uçları yönetici yetkisi gerektirir
router.use(requireAdmin);

// GET /api/admin/coverage — 81 il kapsama raporu + etkinlik kaynak durumu
router.get('/coverage', (req, res) => {
  res.json({
    coverage: getCoverageReport(),
    eventSystem: getEventSystemStatus(),
  });
});

// ═══════════════════════════════════════════════════════
// ŞEHİRLER
// ═══════════════════════════════════════════════════════
router.post('/cities', (req, res) => {
  const { id, name, country = 'Türkiye', emoji = '🏙️', image = '', description = '', region, plateCode } = req.body || {};
  if (!id || !name) return res.status(400).json({ error: 'id ve name zorunludur.' });
  const slug = String(id).toLowerCase().trim().replace(/\s+/g, '-');

  const cities = [...getRawCities()];
  if (cities.some(c => c.id === slug)) {
    return res.status(409).json({ error: 'Bu şehir ID zaten mevcut.' });
  }

  const city = {
    id: slug,
    name: String(name).trim(),
    country,
    emoji,
    image,
    description,
    ...(region ? { region } : {}),
    ...(plateCode ? { plateCode } : {}),
    updatedAt: new Date().toISOString(),
  };

  cities.push(city);
  writeJson('cities', cities, { createBackup: true });
  res.status(201).json({ city });
});

router.put('/cities/:id', (req, res) => {
  const { id } = req.params;
  const cities = [...getRawCities()];
  const idx = cities.findIndex(c => c.id === id);
  if (idx < 0) return res.status(404).json({ error: 'Şehir bulunamadı.' });

  const allowed = ['name', 'emoji', 'image', 'description', 'region', 'plateCode'];
  const patch = {};
  for (const k of allowed) {
    if (req.body?.[k] !== undefined) patch[k] = req.body[k];
  }
  cities[idx] = { ...cities[idx], ...patch, updatedAt: new Date().toISOString() };
  writeJson('cities', cities, { createBackup: true });
  res.json({ city: cities[idx] });
});

// ═══════════════════════════════════════════════════════
// GEZİ NOKTALARI (PLACES)
// ═══════════════════════════════════════════════════════
router.get('/places', (req, res) => {
  const { cityId, onlyUnverified, onlyMissingImage, q } = req.query;
  const cityMap = getCityMap();
  let list = getRawPlaces().map(p => normalizePlace(p, cityMap));

  if (cityId && cityId !== 'all') list = list.filter(p => p.cityId === cityId);
  if (onlyUnverified === '1') list = list.filter(p => p.verificationStatus !== 'verified');
  if (onlyMissingImage === '1') list = list.filter(p => !p.image);
  if (q && q.trim()) {
    const needle = q.trim().toLocaleLowerCase('tr');
    list = list.filter(p =>
      p.name.toLocaleLowerCase('tr').includes(needle) ||
      (p.address || '').toLocaleLowerCase('tr').includes(needle)
    );
  }

  res.json({ places: list, total: list.length });
});

router.post('/places', (req, res) => {
  const body = req.body || {};
  const { cityId, name, category, description, lat, lng } = body;
  if (!cityId || !name || !category || !description) {
    return res.status(400).json({ error: 'cityId, name, category ve description zorunludur.' });
  }
  if (!Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) {
    return res.status(400).json({ error: 'Geçerli enlem (lat) ve boylam (lng) koordinatları girin.' });
  }

  const cities = getRawCities();
  if (!cities.some(c => c.id === cityId)) {
    return res.status(400).json({ error: 'Geçersiz cityId.' });
  }

  const places = [...getRawPlaces()];
  const dup = places.find(
    p => p.cityId === cityId && p.name.toLocaleLowerCase('tr').trim() === String(name).toLocaleLowerCase('tr').trim()
  );
  if (dup) {
    return res.status(409).json({ error: `Bu şehirde "${name}" adında bir kayıt zaten var (ID: ${dup.id}).` });
  }

  const maxNumericId = places.reduce((m, p) => (typeof p.id === 'number' && p.id > m ? p.id : m), 0);
  const nowIso = new Date().toISOString();

  const newPlace = {
    id: maxNumericId + 1,
    cityId,
    district: body.district || null,
    name: String(name).trim(),
    category,
    tags: Array.isArray(body.tags) ? body.tags : String(body.tags || '').split(',').map(s => s.trim()).filter(Boolean),
    rating: Number(body.rating) || 4.5,
    priceLevel: Number(body.priceLevel) || 0,
    duration: Number(body.duration) || 60,
    image: body.image || '',
    secondaryImage: body.secondaryImage || '',
    atmosphereImage: body.atmosphereImage || '',
    photos: Array.isArray(body.photos) ? body.photos : [body.image, body.secondaryImage, body.atmosphereImage].filter(Boolean),
    description: String(description).trim(),
    address: body.address || '',
    lat: Number(lat),
    lng: Number(lng),
    openHours: body.openHours || `${body.openTime || '09:00'} - ${body.closeTime || '18:00'}`,
    openTime: body.openTime || '09:00',
    closeTime: body.closeTime || '18:00',
    bestTime: body.bestTime || 'Sabah veya öğleden sonra',
    price: body.price || { student: 'Belirtilmedi', adult: 'Belirtilmedi', tourist: 'Belirtilmedi' },
    museumCardValid: Boolean(body.museumCardValid),
    ticketInfo: body.ticketInfo || null,
    reservationUrl: body.reservationUrl || null,
    whyVisit: Array.isArray(body.whyVisit) ? body.whyVisit : [],
    story: body.story || '',
    visitTip: body.visitTip || '',
    source: body.source || `admin:${req.user.email}`,
    lastVerifiedAt: body.verified ? nowIso : null,
    verificationStatus: body.verified ? 'verified' : 'needs_verification',
  };

  places.push(newPlace);
  writeJson('places', places, { createBackup: true });
  res.status(201).json({ place: normalizePlace(newPlace, getCityMap()) });
});

router.put('/places/:id', (req, res) => {
  const { id } = req.params;
  const places = [...getRawPlaces()];
  const idx = places.findIndex(p => String(p.id) === String(id));
  if (idx < 0) return res.status(404).json({ error: 'Gezi noktası bulunamadı.' });

  const body = req.body || {};
  const nowIso = new Date().toISOString();
  const updated = {
    ...places[idx],
    ...body,
    id: places[idx].id, // ID değiştirilemez
    ...(body.lat !== undefined ? { lat: Number(body.lat) } : {}),
    ...(body.lng !== undefined ? { lng: Number(body.lng) } : {}),
    ...(body.duration !== undefined ? { duration: Number(body.duration) } : {}),
    ...(body.priceLevel !== undefined ? { priceLevel: Number(body.priceLevel) } : {}),
    ...(body.verificationStatus === 'verified' ? { lastVerifiedAt: nowIso } : {}),
  };

  places[idx] = updated;
  writeJson('places', places, { createBackup: true });
  res.json({ place: normalizePlace(updated, getCityMap()) });
});

router.patch('/places/:id/verify', (req, res) => {
  const { id } = req.params;
  const { status = 'verified', source } = req.body || {};
  const places = [...getRawPlaces()];
  const idx = places.findIndex(p => String(p.id) === String(id));
  if (idx < 0) return res.status(404).json({ error: 'Gezi noktası bulunamadı.' });

  places[idx] = {
    ...places[idx],
    verificationStatus: status,
    lastVerifiedAt: status === 'verified' ? new Date().toISOString() : null,
    ...(source ? { source } : {}),
  };
  writeJson('places', places, { createBackup: true });
  res.json({ place: normalizePlace(places[idx], getCityMap()) });
});

// ═══════════════════════════════════════════════════════
// ETKİNLİKLER (EVENTS)
// ═══════════════════════════════════════════════════════
router.get('/events', (req, res) => {
  const { cityId, status, q } = req.query;
  const cityMap = getCityMap();
  let list = getRawEvents().map(e => normalizeEvent(e, cityMap));

  if (cityId && cityId !== 'all') list = list.filter(e => e.cityId === cityId);
  if (status && status !== 'all') list = list.filter(e => e.status === status);
  if (q && q.trim()) {
    const needle = q.trim().toLocaleLowerCase('tr');
    list = list.filter(e =>
      e.name.toLocaleLowerCase('tr').includes(needle) ||
      (e.venueName || '').toLocaleLowerCase('tr').includes(needle)
    );
  }
  list.sort((a, b) => new Date(b.startsAt || 0) - new Date(a.startsAt || 0));
  res.json({ events: list.slice(0, 200), total: list.length });
});

router.post('/events', (req, res) => {
  const body = req.body || {};
  const { cityId, name, category, startsAt, endsAt, venueName } = body;
  if (!cityId || !name || !category || !startsAt || !endsAt || !venueName) {
    return res.status(400).json({ error: 'cityId, name, category, startsAt, endsAt ve venueName zorunludur.' });
  }

  const events = [...getRawEvents()];
  const nowIso = new Date().toISOString();
  const isFree = Boolean(body.isFree || Number(body.priceFrom || 0) === 0);

  const newEvent = {
    id: `ev_${cityId}_${crypto.randomBytes(4).toString('hex')}`,
    cityId,
    district: body.district || null,
    type: 'event',
    category,
    name: String(name).trim(),
    subtitle: body.subtitle || '',
    description: body.description || '',
    tags: Array.isArray(body.tags) ? body.tags : String(body.tags || '').split(',').map(s => s.trim()).filter(Boolean),
    image: body.image || '',
    startsAt,
    endsAt,
    duration: Number(body.duration) || 120,
    venueName: String(venueName).trim(),
    venueAddress: body.venueAddress || '',
    lat: Number.isFinite(Number(body.lat)) ? Number(body.lat) : null,
    lng: Number.isFinite(Number(body.lng)) ? Number(body.lng) : null,
    price: {
      isFree,
      from: isFree ? 0 : Number(body.priceFrom || 0),
      label: isFree ? 'Ücretsiz' : `${body.priceFrom} TL`,
    },
    ticketUrl: body.ticketUrl || null,
    organizer: body.organizer || '',
    isFeatured: Boolean(body.isFeatured),
    source: body.source || `admin:${req.user.email}`,
    verificationStatus: body.verified ? 'verified' : 'needs_verification',
    lastUpdatedAt: nowIso,
    lastVerifiedAt: body.verified ? nowIso : null,
    status: 'active',
  };

  events.unshift(newEvent);
  writeJson('events', events, { createBackup: true });
  res.status(201).json({ event: normalizeEvent(newEvent, getCityMap()) });
});

router.put('/events/:id', (req, res) => {
  const { id } = req.params;
  const events = [...getRawEvents()];
  const idx = events.findIndex(e => String(e.id) === String(id));
  if (idx < 0) return res.status(404).json({ error: 'Etkinlik bulunamadı.' });

  const nowIso = new Date().toISOString();
  events[idx] = {
    ...events[idx],
    ...(req.body || {}),
    id: events[idx].id,
    lastUpdatedAt: nowIso,
  };
  writeJson('events', events, { createBackup: true });
  res.json({ event: normalizeEvent(events[idx], getCityMap()) });
});

router.patch('/events/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {}; // 'active' | 'unpublished'
  if (!['active', 'unpublished'].includes(status)) {
    return res.status(400).json({ error: 'status active veya unpublished olmalıdır.' });
  }
  const events = [...getRawEvents()];
  const idx = events.findIndex(e => String(e.id) === String(id));
  if (idx < 0) return res.status(404).json({ error: 'Etkinlik bulunamadı.' });

  events[idx] = {
    ...events[idx],
    status,
    lastUpdatedAt: new Date().toISOString(),
  };
  writeJson('events', events, { createBackup: true });
  res.json({ event: normalizeEvent(events[idx], getCityMap()) });
});

// POST /api/admin/events/sync — Harici kaynaklardan etkinlik senkronizasyonu tetikle
router.post('/events/sync', async (req, res) => {
  const result = await syncExternalEventFeeds();
  res.json(result);
});

module.exports = router;
