const express = require('express');
const router = express.Router();
const {
  getEnrichedCities,
  getPlacesRaw,
  normalizePlace,
  haversineKm,
  getCoverageReport,
} = require('../lib/dataStore');

// GET /api/places/cities - 81 il + bölgeler + turlar (plaka, bölge, koordinat, mekan/etkinlik sayısı)
router.get('/cities', (req, res) => {
  const { region, hasPlaces, includeTours = '1', lat, lng } = req.query;
  let list = getEnrichedCities();

  if (includeTours === '0' || includeTours === 'false') {
    list = list.filter((c) => !c.isTour);
  }
  if (region && region !== 'all') {
    list = list.filter((c) => c.region === region);
  }
  if (hasPlaces === '1' || hasPlaces === 'true') {
    list = list.filter((c) => c.placeCount > 0);
  }

  const userLat = lat != null ? parseFloat(lat) : null;
  const userLng = lng != null ? parseFloat(lng) : null;
  if (Number.isFinite(userLat) && Number.isFinite(userLng)) {
    list = list.map((c) => {
      const dist = haversineKm(userLat, userLng, c.lat, c.lng);
      return { ...c, distanceKm: dist != null ? Math.round(dist) : null };
    });
  }

  res.json(list);
});

// GET /api/places/coverage - 81 il kapsama özeti (salt-okunur)
router.get('/coverage', (req, res) => {
  res.json(getCoverageReport());
});

// GET /api/places/all - Tüm şehirlerdeki mekanlarda filtreli/yakınlık bazlı listeleme
router.get('/all', (req, res) => {
  const { cityId, category, maxPrice, free, q, lat, lng, radiusKm, limit = '50' } = req.query;
  let list = getPlacesRaw().map(normalizePlace);

  if (cityId && cityId !== 'all') {
    list = list.filter((p) => p.cityId === cityId);
  }
  if (category && category !== 'all') {
    list = list.filter((p) => p.category === category);
  }
  if (free === '1' || free === 'true') {
    list = list.filter((p) => p.priceLevel === 0);
  }
  if (maxPrice !== undefined && maxPrice !== '') {
    const max = parseInt(maxPrice, 10);
    if (!Number.isNaN(max)) list = list.filter((p) => (p.priceLevel ?? 0) <= max);
  }
  if (q && q.trim()) {
    const needle = q.trim().toLocaleLowerCase('tr');
    list = list.filter((p) =>
      [p.name, p.description, p.address, p.district, ...(p.tags || [])]
        .filter(Boolean)
        .some((s) => String(s).toLocaleLowerCase('tr').includes(needle))
    );
  }

  const userLat = lat != null ? parseFloat(lat) : null;
  const userLng = lng != null ? parseFloat(lng) : null;
  if (Number.isFinite(userLat) && Number.isFinite(userLng)) {
    list = list
      .map((p) => {
        const d = haversineKm(userLat, userLng, p.lat, p.lng);
        return { ...p, distanceKm: d != null ? Math.round(d * 10) / 10 : null };
      })
      .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));

    const maxR = radiusKm ? parseFloat(radiusKm) : null;
    if (Number.isFinite(maxR)) {
      list = list.filter((p) => p.distanceKm != null && p.distanceKm <= maxR);
    }
  } else {
    list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }

  const maxLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 400);
  res.json({ places: list.slice(0, maxLimit), total: list.length });
});

// GET /api/places/detail/:id - Tekil mekan detayı + aynı şehirdeki yakın yerler
router.get('/detail/:id', (req, res) => {
  const idParam = req.params.id;
  const allPlaces = getPlacesRaw();
  const raw = allPlaces.find((p) => String(p.id) === String(idParam));
  if (!raw) {
    return res.status(404).json({ error: 'PLACE_NOT_FOUND', message: 'Mekan bulunamadı.' });
  }
  const place = normalizePlace(raw);
  const city = getEnrichedCities().find((c) => c.id === place.cityId) || null;
  const nearby = allPlaces
    .filter((p) => p.cityId === place.cityId && String(p.id) !== String(place.id))
    .map((p) => {
      const dist = haversineKm(place.lat, place.lng, p.lat, p.lng);
      return { ...normalizePlace(p), distanceKm: dist != null ? Math.round(dist * 10) / 10 : null };
    })
    .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))
    .slice(0, 6);

  res.json({ place, city, nearby });
});

// GET /api/places/:cityId - Şehir veya Tur rotası için mekanlar (filtreli)
router.get('/:cityId', (req, res) => {
  const { cityId } = req.params;
  const { category, maxPrice, free, tags, q } = req.query;

  const cities = getEnrichedCities();
  const city = cities.find((c) => c.id === cityId) || null;

  let filtered = getPlacesRaw().map(normalizePlace);
  if (city?.isTour && Array.isArray(city.cityIds)) {
    const idSet = new Set(city.cityIds);
    filtered = filtered.filter((p) => idSet.has(p.cityId));
  } else {
    filtered = filtered.filter((p) => p.cityId === cityId);
  }

  if (category && category !== 'all') {
    filtered = filtered.filter((p) => p.category === category);
  }

  if (free === '1' || free === 'true') {
    filtered = filtered.filter((p) => p.priceLevel === 0);
  }

  if (maxPrice !== undefined && maxPrice !== '') {
    const max = parseInt(maxPrice, 10);
    if (!Number.isNaN(max)) {
      filtered = filtered.filter((p) => (p.priceLevel ?? 0) <= max);
    }
  }

  if (tags) {
    const tagList = tags.split(',').map((t) => t.trim().toLocaleLowerCase('tr'));
    filtered = filtered.filter((p) =>
      (p.tags || []).some((t) => tagList.includes(String(t).toLocaleLowerCase('tr')))
    );
  }

  if (q && q.trim()) {
    const needle = q.trim().toLocaleLowerCase('tr');
    filtered = filtered.filter((p) =>
      [p.name, p.description, p.address, p.district, ...(p.tags || [])]
        .filter(Boolean)
        .some((s) => String(s).toLocaleLowerCase('tr').includes(needle))
    );
  }

  res.json({
    city,
    places: filtered,
    total: filtered.length,
  });
});

// GET /api/places/:cityId/categories - Şehir/tur için mevcut kategoriler
router.get('/:cityId/categories', (req, res) => {
  const { cityId } = req.params;
  const city = getEnrichedCities().find((c) => c.id === cityId);
  const all = getPlacesRaw();
  const cityPlaces =
    city?.isTour && Array.isArray(city.cityIds)
      ? all.filter((p) => city.cityIds.includes(p.cityId))
      : all.filter((p) => p.cityId === cityId);
  const categories = [...new Set(cityPlaces.map((p) => p.category).filter(Boolean))];
  res.json(categories);
});

module.exports = router;
