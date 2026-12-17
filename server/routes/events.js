const express = require('express');
const router = express.Router();
const { getNormalizedEvents, getEnrichedCities } = require('../lib/dataStore');
const { getEventSystemStatus } = require('../lib/eventSync');
const { TARGET_EVENT_CATEGORIES } = require('../lib/turkeyProvinces');

function filterEvents(list, query) {
  const {
    cityId,
    category,
    from,
    to,
    maxPrice,
    free,
    featured,
    q,
    includePast,
    archiveOnly,
    verifiedOnly,
    weekend,
  } = query;

  let filtered = list.filter(e => e.status !== 'unpublished');

  if (archiveOnly === '1' || archiveOnly === 'true') {
    filtered = filtered.filter(e => e.isExpired);
  } else if (includePast !== '1' && includePast !== 'true') {
    // Varsayılan: yalnızca güncel/yaklaşan etkinlikler (geçmiş etkinlikler aktif listede görünmez)
    filtered = filtered.filter(e => !e.isExpired);
  }

  if (verifiedOnly === '1' || verifiedOnly === 'true') {
    filtered = filtered.filter(e => e.verificationStatus === 'verified');
  }

  if (cityId && cityId !== 'all') {
    filtered = filtered.filter(e => e.cityId === cityId);
  }

  if (category && category !== 'all') {
    filtered = filtered.filter(e => e.category === category);
  }

  if (weekend === '1' || weekend === 'true') {
    filtered = filtered.filter(e => {
      if (!e.startsAt) return false;
      const d = new Date(e.startsAt).getDay();
      return d === 0 || d === 5 || d === 6; // Cuma akşam / Cumartesi / Pazar
    });
  }

  if (from) {
    const fromDate = new Date(from);
    if (!Number.isNaN(fromDate.getTime())) {
      filtered = filtered.filter(e => e.endsAt && new Date(e.endsAt) >= fromDate);
    }
  }
  if (to) {
    const toDate = new Date(to);
    if (!Number.isNaN(toDate.getTime())) {
      filtered = filtered.filter(e => e.startsAt && new Date(e.startsAt) <= toDate);
    }
  }

  if (free === '1' || free === 'true') {
    filtered = filtered.filter(e => e.price?.isFree === true || (e.price?.from ?? 0) === 0);
  }

  if (maxPrice !== undefined && maxPrice !== '') {
    const max = parseInt(maxPrice, 10);
    if (!Number.isNaN(max)) {
      filtered = filtered.filter(e => (e.price?.from ?? 0) <= max);
    }
  }

  if (featured === '1' || featured === 'true') {
    filtered = filtered.filter(e => e.isFeatured === true);
  }

  if (q && q.trim()) {
    const needle = q.trim().toLocaleLowerCase('tr');
    filtered = filtered.filter(e =>
      [e.name, e.subtitle, e.description, e.venueName, e.cityName, e.district, ...(e.tags || [])]
        .filter(Boolean)
        .some(s => String(s).toLocaleLowerCase('tr').includes(needle))
    );
  }

  return filtered;
}

// GET /api/events/meta/status — Etkinlik kaynak durumu, aktif/arşiv sayıları ve doğrulama istatistikleri
router.get('/meta/status', (req, res) => {
  res.json({
    ...getEventSystemStatus(),
    targetCategories: TARGET_EVENT_CATEGORIES,
  });
});

// GET /api/events — Tüm şehirlerdeki etkinlikler (filtreli, tarih sırasına göre)
router.get('/', (req, res) => {
  const all = getNormalizedEvents();
  const filtered = filterEvents(all, req.query);

  filtered.sort((a, b) => {
    const da = new Date(a.startsAt).getTime();
    const db = new Date(b.startsAt).getTime();
    if (req.query.archiveOnly === '1' || req.query.archiveOnly === 'true') {
      return db - da; // Arşivde en yakın geçmiş üstte
    }
    if (da !== db) return da - db;
    return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
  });

  const activeCount = all.filter(e => e.status === 'active').length;
  const expiredCount = all.filter(e => e.status === 'expired').length;

  res.json({
    events: filtered,
    total: filtered.length,
    meta: {
      activeCount,
      expiredCount,
      showingArchive: req.query.archiveOnly === '1' || req.query.archiveOnly === 'true',
      includePast: req.query.includePast === '1' || req.query.includePast === 'true',
    },
  });
});

// GET /api/events/cities — Şehir başına aktif etkinlik sayısı
router.get('/cities', (req, res) => {
  const events = getNormalizedEvents();
  const counts = events.reduce((acc, e) => {
    if (e.status !== 'active') return acc;
    acc[e.cityId] = (acc[e.cityId] || 0) + 1;
    return acc;
  }, {});
  res.json(counts);
});

// GET /api/events/categories — Kategori listesi
router.get('/categories', (req, res) => {
  const events = getNormalizedEvents();
  const existing = [...new Set(events.map(e => e.category))];
  res.json(existing);
});

// GET /api/events/:cityId — Şehre göre etkinlikler
router.get('/:cityId', (req, res) => {
  const { cityId } = req.params;
  const cities = getEnrichedCities();
  const city = cities.find(c => c.id === cityId) || null;
  const all = getNormalizedEvents();
  const filtered = filterEvents(all, { ...req.query, cityId });

  filtered.sort((a, b) => {
    const da = new Date(a.startsAt).getTime();
    const db = new Date(b.startsAt).getTime();
    if (da !== db) return da - db;
    return (b.popularity || 0) - (a.popularity || 0);
  });

  const cityAll = all.filter(e => e.cityId === cityId && e.status !== 'unpublished');
  res.json({
    city,
    events: filtered,
    total: filtered.length,
    meta: {
      activeCount: cityAll.filter(e => e.status === 'active').length,
      expiredCount: cityAll.filter(e => e.status === 'expired').length,
    },
  });
});

// GET /api/events/:cityId/today — Bugün ve önümüzdeki 24 saat
router.get('/:cityId/today', (req, res) => {
  const { cityId } = req.params;
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const filtered = getNormalizedEvents()
    .filter(e => e.cityId === cityId && e.status === 'active')
    .filter(e => {
      const start = new Date(e.startsAt);
      const end = new Date(e.endsAt);
      return start <= tomorrow && end >= now;
    })
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));

  res.json({ events: filtered, total: filtered.length });
});

module.exports = router;
