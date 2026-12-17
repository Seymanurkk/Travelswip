const express = require('express');
const router = express.Router();
const {
  getEnrichedCities,
  getPlacesRaw,
  getEventsRaw,
  normalizePlace,
  normalizeEvent,
  haversineKm,
} = require('../lib/dataStore');

// GET /api/search
// Query: q, cityId, category, maxPrice, free, from, to, lat, lng, radiusKm, type (all|cities|places|events), includePast
router.get('/', (req, res) => {
  const {
    q = '',
    cityId,
    category,
    maxPrice,
    free,
    from,
    to,
    lat,
    lng,
    radiusKm,
    type = 'all',
    includePast = '0',
    limit = '40',
  } = req.query;

  const needle = String(q).trim().toLocaleLowerCase('tr');
  const maxLimit = Math.min(Math.max(parseInt(limit, 10) || 40, 1), 150);
  const userLat = lat != null && lat !== '' ? parseFloat(lat) : null;
  const userLng = lng != null && lng !== '' ? parseFloat(lng) : null;
  const hasGeo = Number.isFinite(userLat) && Number.isFinite(userLng);
  const maxR = radiusKm ? parseFloat(radiusKm) : null;

  const allCities = getEnrichedCities();
  const cityNameMap = new Map(allCities.map((c) => [c.id, c.name]));

  // 1. Şehirler
  let cities = [];
  if (type === 'all' || type === 'cities') {
    cities = allCities.filter((c) => !c.isTour);
    if (needle) {
      cities = cities.filter((c) =>
        [c.name, c.region, c.plateCode, c.description]
          .filter(Boolean)
          .some((s) => String(s).toLocaleLowerCase('tr').includes(needle))
      );
    }
    if (hasGeo) {
      cities = cities
        .map((c) => {
          const d = haversineKm(userLat, userLng, c.lat, c.lng);
          return { ...c, distanceKm: d != null ? Math.round(d) : null };
        })
        .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    } else {
      cities.sort((a, b) => (b.placeCount || 0) - (a.placeCount || 0));
    }
    cities = cities.slice(0, maxLimit);
  }

  // 2. Mekanlar
  let places = [];
  if (type === 'all' || type === 'places') {
    places = getPlacesRaw().map((raw) => {
      const p = normalizePlace(raw);
      return { ...p, cityName: cityNameMap.get(p.cityId) || p.cityId };
    });

    if (cityId && cityId !== 'all') {
      places = places.filter((p) => p.cityId === cityId);
    }
    if (category && category !== 'all') {
      places = places.filter((p) => p.category === category);
    }
    if (free === '1' || free === 'true') {
      places = places.filter((p) => p.priceLevel === 0);
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      const mp = parseInt(maxPrice, 10);
      if (!Number.isNaN(mp)) places = places.filter((p) => (p.priceLevel ?? 0) <= mp);
    }
    if (needle) {
      places = places.filter((p) =>
        [p.name, p.cityName, p.district, p.address, p.description, ...(p.tags || [])]
          .filter(Boolean)
          .some((s) => String(s).toLocaleLowerCase('tr').includes(needle))
      );
    }
    if (hasGeo) {
      places = places
        .map((p) => {
          const d = haversineKm(userLat, userLng, p.lat, p.lng);
          return { ...p, distanceKm: d != null ? Math.round(d * 10) / 10 : null };
        })
        .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
      if (Number.isFinite(maxR)) {
        places = places.filter((p) => p.distanceKm != null && p.distanceKm <= maxR);
      }
    } else {
      places.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
    places = places.slice(0, maxLimit);
  }

  // 3. Etkinlikler
  let events = [];
  if (type === 'all' || type === 'events') {
    events = getEventsRaw()
      .map((raw) => {
        const e = normalizeEvent(raw);
        return { ...e, cityName: cityNameMap.get(e.cityId) || e.cityId };
      })
      .filter((e) => e.isPublished);

    if (includePast !== '1' && includePast !== 'true') {
      events = events.filter((e) => !e.isExpired);
    }
    if (cityId && cityId !== 'all') {
      events = events.filter((e) => e.cityId === cityId);
    }
    if (category && category !== 'all') {
      events = events.filter((e) => e.category === category);
    }
    if (free === '1' || free === 'true') {
      events = events.filter((e) => e.price?.isFree === true);
    }
    if (from) {
      const fd = new Date(from);
      if (!Number.isNaN(fd.getTime())) {
        events = events.filter((e) => new Date(e.endsAt || e.startsAt) >= fd);
      }
    }
    if (to) {
      const td = new Date(to);
      if (!Number.isNaN(td.getTime())) {
        events = events.filter((e) => new Date(e.startsAt) <= td);
      }
    }
    if (needle) {
      events = events.filter((e) =>
        [e.name, e.cityName, e.district, e.venueName, e.venueAddress, e.description, ...(e.tags || [])]
          .filter(Boolean)
          .some((s) => String(s).toLocaleLowerCase('tr').includes(needle))
      );
    }
    if (hasGeo) {
      events = events
        .map((e) => {
          const d = haversineKm(userLat, userLng, e.lat, e.lng);
          return { ...e, distanceKm: d != null ? Math.round(d * 10) / 10 : null };
        })
        .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
      if (Number.isFinite(maxR)) {
        events = events.filter((e) => e.distanceKm != null && e.distanceKm <= maxR);
      }
    } else {
      events.sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));
    }
    events = events.slice(0, maxLimit);
  }

  res.json({
    query: q,
    counts: {
      cities: cities.length,
      places: places.length,
      events: events.length,
      total: cities.length + places.length + events.length,
    },
    cities,
    places,
    events,
  });
});

module.exports = router;
