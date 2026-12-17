const express = require('express');
const router = express.Router();
const store = require('../lib/dataStore');

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// GET /api/places/cities - All cities with live placeCount & eventCount
router.get('/cities', (req, res) => {
  res.json(store.getCities());
});

// GET /api/places/featured - Top rated / nearby places across Turkey
router.get('/featured', (req, res) => {
  const { category, free, lat, lng, limit = 12 } = req.query;
  let list = store.getPlaces().filter(p => p.image);

  if (category && category !== 'all') {
    list = list.filter(p => p.category === category);
  }
  if (free === '1' || free === 'true') {
    list = list.filter(p => p.priceLevel === 0);
  }

  const uLat = parseFloat(lat);
  const uLng = parseFloat(lng);
  if (!Number.isNaN(uLat) && !Number.isNaN(uLng)) {
    list = list
      .map(p => ({ ...p, distanceKm: Math.round(haversineKm(uLat, uLng, p.lat, p.lng) * 10) / 10 }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  } else {
    list = list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }

  const max = Math.min(50, Math.max(1, parseInt(limit, 10) || 12));
  res.json({ places: list.slice(0, max), total: list.length });
});

// GET /api/places/item/:placeId - Single place detail
router.get('/item/:placeId', (req, res) => {
  const place = store.getPlaceById(req.params.placeId);
  if (!place) return res.status(404).json({ error: 'Mekan bulunamadı' });
  res.json(place);
});

// GET /api/places/:cityId - Places for a city (or regional tour) with filters
router.get('/:cityId', (req, res) => {
  const { cityId } = req.params;
  const { category, maxPrice, tags, district, free, q } = req.query;

  let filtered = store.getPlaces({ cityId });

  if (category && category !== 'all') {
    filtered = filtered.filter(p => p.category === category);
  }

  if (free === '1' || free === 'true') {
    filtered = filtered.filter(p => p.priceLevel === 0);
  } else if (maxPrice !== undefined && maxPrice !== '') {
    const maxP = parseInt(maxPrice, 10);
    if (!Number.isNaN(maxP)) {
      filtered = filtered.filter(p => (p.priceLevel ?? 0) <= maxP);
    }
  }

  if (district && district.trim()) {
    const needle = district.trim().toLocaleLowerCase('tr');
    filtered = filtered.filter(p =>
      (p.district && p.district.toLocaleLowerCase('tr').includes(needle)) ||
      (p.address && p.address.toLocaleLowerCase('tr').includes(needle))
    );
  }

  if (tags) {
    const tagList = tags.split(',').map(t => t.trim().toLocaleLowerCase('tr')).filter(Boolean);
    filtered = filtered.filter(p =>
      (p.tags || []).some(t => tagList.includes(String(t).toLocaleLowerCase('tr')))
    );
  }

  if (q && q.trim()) {
    const needle = q.trim().toLocaleLowerCase('tr');
    filtered = filtered.filter(p =>
      [p.name, p.description, p.address, p.district, p.category, ...(p.tags || [])]
        .filter(Boolean)
        .some(s => String(s).toLocaleLowerCase('tr').includes(needle))
    );
  }

  const city = store.getCities().find(c => c.id === cityId) || null;
  res.json({
    city,
    places: filtered,
    total: filtered.length,
  });
});

// GET /api/places/:cityId/categories - Available categories for a city or tour
router.get('/:cityId/categories', (req, res) => {
  const cityPlaces = store.getPlaces({ cityId: req.params.cityId });
  const categories = [...new Set(cityPlaces.map(p => p.category).filter(Boolean))];
  res.json(categories);
});

module.exports = router;
