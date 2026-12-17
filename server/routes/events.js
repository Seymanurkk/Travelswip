const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();
const {
  getEventsRaw,
  getEnrichedCities,
  normalizeEvent,
} = require('../lib/dataStore');

const BENCHMARKS_FILE = path.join(__dirname, '..', 'data', 'event-price-benchmarks.json');

function loadPriceBenchmarks() {
  try {
    return JSON.parse(fs.readFileSync(BENCHMARKS_FILE, 'utf8'));
  } catch {
    return null;
  }
}

function getUpcomingWeekendBounds() {
  const now = new Date();
  const day = now.getDay(); // 0=Sun, 6=Sat
  const sat = new Date(now);
  if (day === 0) {
    sat.setDate(now.getDate() - 1);
  } else {
    sat.setDate(now.getDate() + (6 - day));
  }
  sat.setHours(0, 0, 0, 0);
  const sun = new Date(sat);
  sun.setDate(sat.getDate() + 1);
  sun.setHours(23, 59, 59, 999);
  return { start: sat, end: sun };
}

function applyEventFilters(list, query) {
  const { category, from, to, maxPrice, free, featured, q, includePast, weekend, cityId } = query;
  let filtered = list.filter((e) => e.isPublished !== false);

  if (cityId && cityId !== 'all') {
    filtered = filtered.filter((e) => e.cityId === cityId);
  }

  // Geçmiş etkinlikler varsayılan olarak aktif listede gösterilmez
  if (includePast !== '1' && includePast !== 'true') {
    filtered = filtered.filter((e) => !e.isExpired);
  }

  if (weekend === '1' || weekend === 'true') {
    const { start, end } = getUpcomingWeekendBounds();
    filtered = filtered.filter((e) => {
      const s = new Date(e.startsAt);
      const en = new Date(e.endsAt || e.startsAt);
      return en >= start && s <= end;
    });
  }

  if (category && category !== 'all') {
    filtered = filtered.filter((e) => e.category === category);
  }
  if (from) {
    const fromDate = new Date(from);
    if (!Number.isNaN(fromDate.getTime())) {
      filtered = filtered.filter((e) => new Date(e.endsAt || e.startsAt) >= fromDate);
    }
  }
  if (to) {
    const toDate = new Date(to);
    if (!Number.isNaN(toDate.getTime())) {
      filtered = filtered.filter((e) => new Date(e.startsAt) <= toDate);
    }
  }
  if (free === '1' || free === 'true') {
    filtered = filtered.filter((e) => e.price?.isFree === true);
  }
  if (maxPrice !== undefined && maxPrice !== '') {
    const max = parseInt(maxPrice, 10);
    if (!Number.isNaN(max)) {
      filtered = filtered.filter((e) => (e.price?.from ?? 0) <= max);
    }
  }
  if (featured === '1' || featured === 'true') {
    filtered = filtered.filter((e) => e.isFeatured === true);
  }
  if (q && q.trim()) {
    const needle = q.trim().toLocaleLowerCase('tr');
    filtered = filtered.filter((e) =>
      [e.name, e.subtitle, e.description, e.venueName, e.venueAddress, e.district, ...(e.tags || [])]
        .filter(Boolean)
        .some((s) => String(s).toLocaleLowerCase('tr').includes(needle))
    );
  }
  return filtered;
}

// GET /api/events — Tüm şehirlerdeki etkinlikler (filtreli, tarih sıralı)
router.get('/', (req, res) => {
  const all = getEventsRaw().map(normalizeEvent);
  const filtered = applyEventFilters(all, req.query);

  filtered.sort((a, b) => {
    const da = new Date(a.startsAt).getTime();
    const db = new Date(b.startsAt).getTime();
    if (da !== db) return da - db;
    return (b.popularity || 0) - (a.popularity || 0);
  });

  const activeTotal = all.filter((e) => !e.isExpired && e.isPublished).length;
  const expiredTotal = all.filter((e) => e.isExpired && e.isPublished).length;

  res.json({
    events: filtered,
    total: filtered.length,
    meta: {
      activeTotal,
      expiredTotal,
      externalFeedConfigured: Boolean(process.env.EVENTS_FEED_URL),
    },
  });
});

// GET /api/events/status — Etkinlik güncelleme ve kapsam durumu
router.get('/status', (req, res) => {
  const all = getEventsRaw().map(normalizeEvent);
  const active = all.filter((e) => !e.isExpired && e.isPublished);
  const expired = all.filter((e) => e.isExpired);
  const dates = all.map((e) => e.startsAt).filter(Boolean).sort();
  res.json({
    total: all.length,
    active: active.length,
    expired: expired.length,
    unpublished: all.filter((e) => !e.isPublished).length,
    unverified: all.filter((e) => e.verificationStatus !== 'verified').length,
    dateRange: dates.length ? { earliest: dates[0], latest: dates[dates.length - 1] } : null,
    externalFeedConfigured: Boolean(process.env.EVENTS_FEED_URL),
    externalFeedHint:
      'Harici resmi etkinlik kaynağı tanımlamak için server/.env içine EVENTS_FEED_URL eklenebilir.',
  });
});

// GET /api/events/cities — Şehir başına aktif etkinlik sayısı
router.get('/cities', (req, res) => {
  const all = getEventsRaw().map(normalizeEvent);
  const counts = all.reduce((acc, e) => {
    if (!e.isPublished || e.isExpired) return acc;
    acc[e.cityId] = (acc[e.cityId] || 0) + 1;
    return acc;
  }, {});
  res.json(counts);
});

// GET /api/events/categories — Etkinlik kategori listesi
router.get('/categories', (req, res) => {
  const categories = [...new Set(getEventsRaw().map((e) => e.category).filter(Boolean))];
  res.json(categories);
});

// GET /api/events/price-benchmarks — Bubilet 2026 kategori & şehir bazlı ortalama fiyat aralıkları
router.get('/price-benchmarks', (req, res) => {
  const benchmarks = loadPriceBenchmarks();
  if (!benchmarks) {
    return res.status(404).json({ error: 'BENCHMARKS_NOT_FOUND', message: 'Fiyat referans tablosu bulunamadı.' });
  }

  const { cityId, category } = req.query;
  let tier = null;
  if (cityId) {
    if (benchmarks.cityTiers?.istanbul?.cities?.includes(cityId)) tier = 'istanbul';
    else if (benchmarks.cityTiers?.major?.cities?.includes(cityId)) tier = 'major';
    else tier = 'anatolia';
  }

  if (category && benchmarks.categories?.[category]) {
    const cat = benchmarks.categories[category];
    return res.json({
      source: benchmarks.source,
      platformNote: benchmarks.platformNote,
      currency: benchmarks.currency,
      updatedAt: benchmarks.updatedAt,
      category,
      label: cat.label,
      cityTier: tier,
      range: tier ? cat.tiers[tier] : cat.tiers,
    });
  }

  if (tier) {
    const byCategory = {};
    for (const [k, v] of Object.entries(benchmarks.categories || {})) {
      byCategory[k] = { label: v.label, ...v.tiers[tier] };
    }
    return res.json({
      source: benchmarks.source,
      platformNote: benchmarks.platformNote,
      currency: benchmarks.currency,
      updatedAt: benchmarks.updatedAt,
      cityId,
      cityTier: tier,
      categories: byCategory,
    });
  }

  res.json(benchmarks);
});

// GET /api/events/:cityId — Şehre veya tura göre etkinlikler
router.get('/:cityId', (req, res) => {
  const { cityId } = req.params;
  const cities = getEnrichedCities();
  const city = cities.find((c) => c.id === cityId) || null;

  let all = getEventsRaw().map(normalizeEvent);
  if (city?.isTour && Array.isArray(city.cityIds)) {
    const idSet = new Set(city.cityIds);
    all = all.filter((e) => idSet.has(e.cityId));
  } else {
    all = all.filter((e) => e.cityId === cityId);
  }

  const filtered = applyEventFilters(all, req.query);
  filtered.sort((a, b) => {
    const da = new Date(a.startsAt).getTime();
    const db = new Date(b.startsAt).getTime();
    if (da !== db) return da - db;
    return (b.popularity || 0) - (a.popularity || 0);
  });

  res.json({
    city,
    events: filtered,
    total: filtered.length,
    expiredCount: all.filter((e) => e.isExpired && e.isPublished).length,
  });
});

// GET /api/events/:cityId/today — Bugün ve önümüzdeki 24 saat
router.get('/:cityId/today', (req, res) => {
  const { cityId } = req.params;
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const filtered = getEventsRaw()
    .map(normalizeEvent)
    .filter((e) => e.isPublished && e.cityId === cityId)
    .filter((e) => {
      const start = new Date(e.startsAt);
      const end = new Date(e.endsAt || e.startsAt);
      return start <= tomorrow && end >= now;
    })
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));

  res.json({ events: filtered, total: filtered.length });
});

module.exports = router;
