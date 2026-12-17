const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const {
  getCitiesRaw,
  getPlacesRaw,
  getEventsRaw,
  saveCities,
  savePlaces,
  saveEvents,
  normalizePlace,
  normalizeEvent,
  getCoverageReport,
} = require('../lib/dataStore');
const { signToken, requireAdmin } = require('../lib/auth');

function getConfiguredAdminPassword() {
  return process.env.ADMIN_PASSWORD || '';
}

// GET /api/admin/status — Admin şifresi yapılandırılmış mı?
router.get('/status', (req, res) => {
  res.json({
    configured: Boolean(getConfiguredAdminPassword()),
    hint: getConfiguredAdminPassword()
      ? null
      : 'Yönetim panelini etkinleştirmek için server/.env dosyasına ADMIN_PASSWORD=<güçlü_şifre> ekleyin ve sunucuyu yeniden başlatın.',
  });
});

// POST /api/admin/login
router.post('/login', (req, res) => {
  const configured = getConfiguredAdminPassword();
  if (!configured) {
    return res.status(503).json({
      error: 'ADMIN_NOT_CONFIGURED',
      message: 'ADMIN_PASSWORD server/.env içinde tanımlı değil.',
    });
  }

  const { password } = req.body || {};
  const a = Buffer.from(String(password || ''));
  const b = Buffer.from(String(configured));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'INVALID_ADMIN_PASSWORD', message: 'Yönetici şifresi hatalı.' });
  }

  const token = signToken({ role: 'admin' });
  res.json({ token, role: 'admin' });
});

// GET /api/admin/me
router.get('/me', requireAdmin, (req, res) => {
  res.json({ authenticated: true, role: 'admin' });
});

// GET /api/admin/coverage — 81 il tam kapsama ve veri kalite raporu
router.get('/coverage', requireAdmin, (req, res) => {
  res.json(getCoverageReport());
});

// POST /api/admin/cities — Yeni şehir ekle (duplicate engelli)
router.post('/cities', requireAdmin, (req, res) => {
  const { id, name, region, plateCode, description = '', image = '', lat, lng } = req.body || {};
  const slug = String(id || name || '')
    .trim()
    .toLowerCase()
    .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ş/g, 's')
    .replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, '');

  if (!slug || !name) {
    return res.status(400).json({ error: 'INVALID_CITY', message: 'Şehir adı ve ID zorunludur.' });
  }

  const cities = getCitiesRaw();
  if (cities.some((c) => c.id === slug)) {
    return res.status(409).json({ error: 'DUPLICATE_CITY', message: 'Bu şehir zaten kayıtlı.' });
  }

  const newCity = {
    id: slug,
    name: String(name).trim(),
    country: 'Türkiye',
    emoji: '🇹🇷',
    region: region || undefined,
    plateCode: plateCode || undefined,
    lat: lat != null && lat !== '' ? Number(lat) : undefined,
    lng: lng != null && lng !== '' ? Number(lng) : undefined,
    image: String(image || '').trim(),
    description: String(description || '').trim(),
  };

  saveCities([...cities, newCity]);
  res.status(201).json({ city: newCity });
});

// GET /api/admin/places — Filtreli mekan listesi
router.get('/places', requireAdmin, (req, res) => {
  const { cityId, verificationStatus, q } = req.query;
  let list = getPlacesRaw().map(normalizePlace);
  if (cityId && cityId !== 'all') list = list.filter((p) => p.cityId === cityId);
  if (verificationStatus && verificationStatus !== 'all') {
    list = list.filter((p) => p.verificationStatus === verificationStatus);
  }
  if (q && q.trim()) {
    const needle = q.trim().toLocaleLowerCase('tr');
    list = list.filter((p) =>
      [p.name, p.address, p.district, p.cityId].filter(Boolean).some((s) => String(s).toLocaleLowerCase('tr').includes(needle))
    );
  }
  res.json({ places: list, total: list.length });
});

// POST /api/admin/places — Yeni gezi noktası ekle (duplicate kontrollü)
router.post('/places', requireAdmin, (req, res) => {
  const body = req.body || {};
  if (!body.cityId || !body.name || !body.category) {
    return res.status(400).json({
      error: 'MISSING_FIELDS',
      message: 'Şehir (cityId), yer adı (name) ve kategori (category) zorunludur.',
    });
  }

  const places = getPlacesRaw();
  const duplicate = places.find(
    (p) =>
      p.cityId === body.cityId &&
      String(p.name || '').trim().toLowerCase() === String(body.name).trim().toLowerCase()
  );
  if (duplicate) {
    return res.status(409).json({
      error: 'DUPLICATE_PLACE',
      message: `"${body.name}" bu şehirde zaten kayıtlı (ID: ${duplicate.id}).`,
    });
  }

  const maxNumericId = places.reduce((max, p) => (typeof p.id === 'number' && p.id > max ? p.id : max), 0);
  const newPlace = {
    id: maxNumericId + 1,
    cityId: String(body.cityId).trim(),
    district: body.district ? String(body.district).trim() : null,
    name: String(body.name).trim(),
    category: String(body.category).trim(),
    tags: Array.isArray(body.tags)
      ? body.tags
      : String(body.tags || '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
    rating: body.rating != null ? Number(body.rating) : 4.5,
    priceLevel: body.priceLevel != null ? Number(body.priceLevel) : 0,
    duration: body.duration != null ? Number(body.duration) : 60,
    image: String(body.image || '').trim(),
    secondaryImage: String(body.secondaryImage || '').trim() || undefined,
    description: String(body.description || '').trim(),
    whyVisit: Array.isArray(body.whyVisit) ? body.whyVisit : [],
    story: String(body.story || '').trim(),
    visitTip: String(body.visitTip || '').trim(),
    address: String(body.address || '').trim(),
    lat: body.lat != null && body.lat !== '' ? Number(body.lat) : null,
    lng: body.lng != null && body.lng !== '' ? Number(body.lng) : null,
    openHours: String(body.openHours || '').trim(),
    openTime: String(body.openTime || '09:00').trim(),
    closeTime: String(body.closeTime || '18:00').trim(),
    bestTime: String(body.bestTime || 'morning').trim(),
    price: body.price || { student: 'Belirtilmedi', adult: 'Belirtilmedi', tourist: 'Belirtilmedi' },
    museumCardValid: Boolean(body.museumCardValid),
    reservationUrl: body.reservationUrl ? String(body.reservationUrl).trim() : null,
    dataSource: String(body.dataSource || 'admin_panel').trim(),
    lastVerifiedAt: body.verificationStatus === 'verified' ? new Date().toISOString() : null,
    verificationStatus: body.verificationStatus || 'needs_verification',
  };

  savePlaces([...places, newPlace]);
  res.status(201).json({ place: normalizePlace(newPlace) });
});

// PUT /api/admin/places/:id — Gezi noktası güncelle
router.put('/places/:id', requireAdmin, (req, res) => {
  const places = getPlacesRaw();
  const idx = places.findIndex((p) => String(p.id) === String(req.params.id));
  if (idx === -1) {
    return res.status(404).json({ error: 'PLACE_NOT_FOUND', message: 'Mekan bulunamadı.' });
  }

  const patch = req.body || {};
  const updated = {
    ...places[idx],
    ...patch,
    id: places[idx].id, // ID değiştirilemez
    lastVerifiedAt:
      patch.verificationStatus === 'verified'
        ? new Date().toISOString()
        : patch.lastVerifiedAt ?? places[idx].lastVerifiedAt ?? null,
  };
  if (typeof patch.tags === 'string') {
    updated.tags = patch.tags.split(',').map((t) => t.trim()).filter(Boolean);
  }
  if (patch.lat !== undefined && patch.lat !== '') updated.lat = Number(patch.lat);
  if (patch.lng !== undefined && patch.lng !== '') updated.lng = Number(patch.lng);
  if (patch.duration !== undefined && patch.duration !== '') updated.duration = Number(patch.duration);

  const next = [...places];
  next[idx] = updated;
  savePlaces(next);
  res.json({ place: normalizePlace(updated) });
});

// DELETE /api/admin/places/:id
router.delete('/places/:id', requireAdmin, (req, res) => {
  const places = getPlacesRaw();
  const next = places.filter((p) => String(p.id) !== String(req.params.id));
  if (next.length === places.length) {
    return res.status(404).json({ error: 'PLACE_NOT_FOUND', message: 'Mekan bulunamadı.' });
  }
  savePlaces(next);
  res.json({ deleted: true, id: req.params.id });
});

// GET /api/admin/events — Tüm etkinlikler (geçmiş ve yayından kaldırılmış dahil)
router.get('/events', requireAdmin, (req, res) => {
  const { cityId, status = 'all', q } = req.query;
  let list = getEventsRaw().map(normalizeEvent);
  if (cityId && cityId !== 'all') list = list.filter((e) => e.cityId === cityId);
  if (status === 'active') list = list.filter((e) => !e.isExpired && e.isPublished);
  else if (status === 'expired') list = list.filter((e) => e.isExpired);
  else if (status === 'unpublished') list = list.filter((e) => !e.isPublished);

  if (q && q.trim()) {
    const needle = q.trim().toLocaleLowerCase('tr');
    list = list.filter((e) =>
      [e.name, e.venueName, e.cityId, e.source].filter(Boolean).some((s) => String(s).toLocaleLowerCase('tr').includes(needle))
    );
  }
  res.json({ events: list, total: list.length });
});

// POST /api/admin/events — Yeni etkinlik ekle
router.post('/events', requireAdmin, (req, res) => {
  const body = req.body || {};
  if (!body.cityId || !body.name || !body.startsAt) {
    return res.status(400).json({
      error: 'MISSING_FIELDS',
      message: 'Şehir (cityId), etkinlik adı (name) ve başlangıç tarihi (startsAt) zorunludur.',
    });
  }

  const events = getEventsRaw();
  const slug = `${body.cityId}-${String(body.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 32)}-${Date.now().toString(36)}`;

  const startsAt = new Date(body.startsAt).toISOString();
  const endsAt = body.endsAt
    ? new Date(body.endsAt).toISOString()
    : new Date(new Date(startsAt).getTime() + (Number(body.duration) || 120) * 60000).toISOString();

  const newEvent = {
    id: slug,
    cityId: String(body.cityId).trim(),
    district: body.district ? String(body.district).trim() : null,
    type: 'event',
    category: String(body.category || 'concert').trim(),
    name: String(body.name).trim(),
    subtitle: String(body.subtitle || '').trim(),
    description: String(body.description || '').trim(),
    tags: Array.isArray(body.tags)
      ? body.tags
      : String(body.tags || '').split(',').map((t) => t.trim()).filter(Boolean),
    image: String(body.image || '').trim(),
    startsAt,
    endsAt,
    duration: Number(body.duration) || 120,
    venueName: String(body.venueName || '').trim(),
    venueAddress: String(body.venueAddress || '').trim(),
    lat: body.lat != null && body.lat !== '' ? Number(body.lat) : null,
    lng: body.lng != null && body.lng !== '' ? Number(body.lng) : null,
    price: {
      from: body.isFree ? 0 : Number(body.priceFrom || 0),
      currency: 'TRY',
      isFree: Boolean(body.isFree),
    },
    ticketUrl: body.ticketUrl ? String(body.ticketUrl).trim() : null,
    source: String(body.source || body.organizer || 'admin_panel').trim(),
    organizer: String(body.organizer || '').trim(),
    lastUpdatedAt: new Date().toISOString(),
    verificationStatus: body.verificationStatus || 'verified',
    isPublished: body.isPublished !== false,
    isFeatured: Boolean(body.isFeatured),
    popularity: Number(body.popularity) || 70,
  };

  saveEvents([...events, newEvent]);
  res.status(201).json({ event: normalizeEvent(newEvent) });
});

// PUT /api/admin/events/:id — Etkinlik güncelle / yayından kaldır
router.put('/events/:id', requireAdmin, (req, res) => {
  const events = getEventsRaw();
  const idx = events.findIndex((e) => String(e.id) === String(req.params.id));
  if (idx === -1) {
    return res.status(404).json({ error: 'EVENT_NOT_FOUND', message: 'Etkinlik bulunamadı.' });
  }

  const patch = req.body || {};
  const updated = {
    ...events[idx],
    ...patch,
    id: events[idx].id,
    lastUpdatedAt: new Date().toISOString(),
  };

  const next = [...events];
  next[idx] = updated;
  saveEvents(next);
  res.json({ event: normalizeEvent(updated) });
});

// POST /api/admin/events/cleanup-expired — Süresi geçmiş etkinlikleri pasife al (silmeden)
router.post('/events/cleanup-expired', requireAdmin, (req, res) => {
  const now = new Date();
  let updatedCount = 0;
  const next = getEventsRaw().map((e) => {
    if (e.isPublished !== false && e.endsAt && new Date(e.endsAt) < now) {
      updatedCount++;
      return { ...e, isPublished: false, lastUpdatedAt: now.toISOString() };
    }
    return e;
  });
  if (updatedCount > 0) saveEvents(next);
  res.json({ archivedCount: updatedCount });
});

// DELETE /api/admin/events/:id
router.delete('/events/:id', requireAdmin, (req, res) => {
  const events = getEventsRaw();
  const next = events.filter((e) => String(e.id) !== String(req.params.id));
  if (next.length === events.length) {
    return res.status(404).json({ error: 'EVENT_NOT_FOUND', message: 'Etkinlik bulunamadı.' });
  }
  saveEvents(next);
  res.json({ deleted: true, id: req.params.id });
});

module.exports = router;
