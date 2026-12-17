const express = require('express');
const router = express.Router();
const store = require('../lib/dataStore');

function filterEventsList(list, query) {
  const { category, from, to, maxPrice, free, featured, q, includePast, district } = query;
  let filtered = [...list];

  const totalBeforeExpiry = filtered.length;
  const archivedCount = filtered.filter(e => e.isPast).length;

  // Geçmiş etkinlikler varsayılan olarak aktif listede gösterilmez
  if (includePast !== '1' && includePast !== 'true') {
    filtered = filtered.filter(e => !e.isPast);
  }

  if (category && category !== 'all') {
    filtered = filtered.filter(e => e.category === category);
  }
  if (district && district.trim()) {
    const dNeedle = district.trim().toLocaleLowerCase('tr');
    filtered = filtered.filter(e =>
      (e.district && e.district.toLocaleLowerCase('tr').includes(dNeedle)) ||
      (e.venueAddress && e.venueAddress.toLocaleLowerCase('tr').includes(dNeedle))
    );
  }
  if (from) {
    const fromDate = new Date(from);
    if (!Number.isNaN(fromDate.getTime())) {
      filtered = filtered.filter(e => new Date(e.endsAt) >= fromDate);
    }
  }
  if (to) {
    const toDate = new Date(to);
    if (!Number.isNaN(toDate.getTime())) {
      filtered = filtered.filter(e => new Date(e.startsAt) <= toDate);
    }
  }
  if (free === '1' || free === 'true') {
    filtered = filtered.filter(e => e.price?.isFree === true);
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
      [e.name, e.subtitle, e.description, e.venueName, e.district, e.cityName, ...(e.tags || [])]
        .filter(Boolean)
        .some(s => String(s).toLocaleLowerCase('tr').includes(needle))
    );
  }

  return { filtered, totalBeforeExpiry, archivedCount };
}

// GET /api/events — Tüm şehirlerdeki etkinlikler
router.get('/', (req, res) => {
  const all = store.getEvents();
  const { filtered, archivedCount } = filterEventsList(all, req.query);

  // Tarih sırasına göre listele (öne çıkanlar aynı gün içinde üstte)
  filtered.sort((a, b) => {
    const da = new Date(a.startsAt).getTime();
    const db = new Date(b.startsAt).getTime();
    if (da !== db) return da - db;
    return (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
  });

  res.json({
    events: filtered,
    total: filtered.length,
    archivedCount,
    activeCount: all.filter(e => !e.isPast).length,
  });
});

// GET /api/events/cities — Şehir başına aktif etkinlik sayısı
router.get('/cities', (req, res) => {
  const all = store.getEvents();
  const counts = all.reduce((acc, e) => {
    if (e.isPast) return acc;
    acc[e.cityId] = (acc[e.cityId] || 0) + 1;
    return acc;
  }, {});
  res.json(counts);
});

// GET /api/events/categories — Kategori listesi
router.get('/categories', (req, res) => {
  const categories = [...new Set(store.getEvents().map(e => e.category).filter(Boolean))];
  res.json(categories);
});

// GET /api/events/:cityId — Şehre (veya tura) göre etkinlikler
router.get('/:cityId', (req, res) => {
  const { cityId } = req.params;
  const cityEvents = store.getEvents({ cityId });
  const { filtered, archivedCount } = filterEventsList(cityEvents, req.query);

  filtered.sort((a, b) => {
    const da = new Date(a.startsAt).getTime();
    const db = new Date(b.startsAt).getTime();
    if (da !== db) return da - db;
    return (b.popularity || 0) - (a.popularity || 0);
  });

  const city = store.getCities().find(c => c.id === cityId) || null;
  res.json({
    city,
    events: filtered,
    total: filtered.length,
    archivedCount,
  });
});

// GET /api/events/:cityId/today — Bugün ve önümüzdeki 24 saat
router.get('/:cityId/today', (req, res) => {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const filtered = store.getEvents({ cityId: req.params.cityId })
    .filter(e => {
      const start = new Date(e.startsAt);
      const end = new Date(e.endsAt);
      return start <= tomorrow && end >= now;
    })
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));

  res.json({ events: filtered, total: filtered.length });
});

module.exports = router;
