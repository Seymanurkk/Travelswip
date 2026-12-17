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

/**
 * GET /api/search
 * Unified search across cities, districts, places, and events.
 * Query params:
 *   q, cityId, district, category, free (1|true), maxPrice (0..3),
 *   from (ISO date), to (ISO date), includePast (1|true),
 *   lat, lng, radiusKm (default 50), limit (default 30)
 */
router.get('/', (req, res) => {
  const {
    q = '',
    cityId = '',
    district = '',
    category = 'all',
    free = '',
    maxPrice = '',
    from = '',
    to = '',
    includePast = '',
    lat = '',
    lng = '',
    radiusKm = '50',
    limit = '30',
  } = req.query;

  const needle = q.trim().toLocaleLowerCase('tr');
  const dNeedle = district.trim().toLocaleLowerCase('tr');
  const maxLimit = Math.min(80, Math.max(1, parseInt(limit, 10) || 30));
  const uLat = parseFloat(lat);
  const uLng = parseFloat(lng);
  const hasGeo = !Number.isNaN(uLat) && !Number.isNaN(uLng);
  const maxRad = parseFloat(radiusKm) || 50;

  // 1. Cities
  let cities = store.getCities();
  if (cityId) cities = cities.filter(c => c.id === cityId);
  if (needle) {
    cities = cities.filter(c =>
      c.name.toLocaleLowerCase('tr').includes(needle) ||
      (c.description && c.description.toLocaleLowerCase('tr').includes(needle))
    );
  }

  // 2. Places
  let places = store.getPlaces(cityId ? { cityId } : {});
  if (category && category !== 'all') {
    places = places.filter(p => p.category === category);
  }
  if (free === '1' || free === 'true') {
    places = places.filter(p => p.priceLevel === 0);
  } else if (maxPrice !== '') {
    const mp = parseInt(maxPrice, 10);
    if (!Number.isNaN(mp)) places = places.filter(p => (p.priceLevel ?? 0) <= mp);
  }
  if (dNeedle) {
    places = places.filter(p =>
      (p.district && p.district.toLocaleLowerCase('tr').includes(dNeedle)) ||
      (p.address && p.address.toLocaleLowerCase('tr').includes(dNeedle))
    );
  }
  if (needle) {
    places = places.filter(p =>
      [p.name, p.cityName, p.district, p.address, p.description, p.category, ...(p.tags || [])]
        .filter(Boolean)
        .some(s => String(s).toLocaleLowerCase('tr').includes(needle))
    );
  }
  if (hasGeo) {
    places = places
      .map(p => ({ ...p, distanceKm: Math.round(haversineKm(uLat, uLng, p.lat, p.lng) * 10) / 10 }))
      .filter(p => p.distanceKm <= maxRad)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  } else {
    places.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  }

  // 3. Events
  let events = store.getEvents(cityId ? { cityId } : {});
  if (includePast !== '1' && includePast !== 'true') {
    events = events.filter(e => !e.isPast);
  }
  if (category && category !== 'all') {
    events = events.filter(e => e.category === category);
  }
  if (free === '1' || free === 'true') {
    events = events.filter(e => e.price?.isFree === true);
  }
  if (dNeedle) {
    events = events.filter(e =>
      (e.district && e.district.toLocaleLowerCase('tr').includes(dNeedle)) ||
      (e.venueAddress && e.venueAddress.toLocaleLowerCase('tr').includes(dNeedle))
    );
  }
  if (from) {
    const fd = new Date(from);
    if (!Number.isNaN(fd.getTime())) events = events.filter(e => new Date(e.endsAt) >= fd);
  }
  if (to) {
    const td = new Date(to);
    if (!Number.isNaN(td.getTime())) events = events.filter(e => new Date(e.startsAt) <= td);
  }
  if (needle) {
    events = events.filter(e =>
      [e.name, e.subtitle, e.cityName, e.district, e.venueName, e.description, ...(e.tags || [])]
        .filter(Boolean)
        .some(s => String(s).toLocaleLowerCase('tr').includes(needle))
    );
  }
  if (hasGeo) {
    events = events
      .map(e => ({ ...e, distanceKm: Math.round(haversineKm(uLat, uLng, e.lat, e.lng) * 10) / 10 }))
      .filter(e => e.distanceKm <= maxRad)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  } else {
    events.sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
  }

  // Extract matching districts for autocomplete
  const districtSet = new Set();
  for (const p of places) if (p.district) districtSet.add(`${p.district}, ${p.cityName}`);

  res.json({
    query: q,
    cities: cities.slice(0, maxLimit),
    places: places.slice(0, maxLimit),
    events: events.slice(0, maxLimit),
    districts: [...districtSet].slice(0, 15),
    totals: {
      cities: cities.length,
      places: places.length,
      events: events.length,
    },
  });
});

module.exports = router;
