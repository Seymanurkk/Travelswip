const express = require('express');
const router = express.Router();
const {
  getEnrichedCities,
  getNormalizedPlaces,
  getNormalizedEvents,
  getCoverageReport,
} = require('../lib/dataStore');
const { TARGET_PLACE_CATEGORIES, REGIONS } = require('../lib/turkeyProvinces');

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

function parsePriceNumber(p) {
  if (!p) return 0;
  const str = String(p).toLowerCase();
  if (str.includes('ücretsiz') || str.includes('free')) return 0;
  const m = str.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

// GET /api/places/cities — 81 il + Kapadokya + Bölge Turları (zenginleştirilmiş)
router.get('/cities', (req, res) => {
  const { region, hasData, q } = req.query;
  let list = getEnrichedCities();

  if (region && region !== 'all') {
    list = list.filter(c => c.region === region);
  }
  if (hasData === '1' || hasData === 'true') {
    list = list.filter(c => c.hasData);
  }
  if (q && q.trim()) {
    const needle = q.trim().toLocaleLowerCase('tr');
    list = list.filter(c =>
      c.name.toLocaleLowerCase('tr').includes(needle) ||
      (c.plateCode && c.plateCode.includes(needle)) ||
      (c.region && c.region.toLocaleLowerCase('tr').includes(needle))
    );
  }

  res.json(list);
});

// GET /api/places/meta — Standart kategoriler ve coğrafi bölgeler
router.get('/meta', (req, res) => {
  res.json({
    regions: REGIONS,
    categories: TARGET_PLACE_CATEGORIES,
  });
});

// GET /api/places/coverage — 81 İl Veri Kapsama ve Kalite Raporu
router.get('/coverage', (req, res) => {
  res.json(getCoverageReport());
});

// GET /api/places/featured/routes — Gerçek mekanlardan dinamik olarak üretilen popüler rota şablonları
router.get('/featured/routes', (req, res) => {
  const cities = getEnrichedCities();
  const places = getNormalizedPlaces();
  const cityMap = new Map(cities.map(c => [c.id, c]));

  const blueprints = [
    { id: 'istanbul-tarih', cityId: 'istanbul', title: 'İstanbul Tarihi Yarımada', badge: '1 GÜN', accent: 'purple', preferredCats: ['landmark', 'museum'], limit: 5 },
    { id: 'ankara-kultur',  cityId: 'ankara',   title: 'Ankara Kültür & Cumhuriyet', badge: '1 GÜN', accent: 'blue',   preferredCats: ['museum', 'landmark', 'park'], limit: 5 },
    { id: 'izmir-sahil',    cityId: 'izmir',    title: 'İzmir Tarih & Sahil',       badge: '1 GÜN', accent: 'cyan',   preferredCats: ['landmark', 'museum', 'park', 'experience'], limit: 5 },
    { id: 'kapadokya-vadi', cityId: 'kapadokya',title: 'Kapadokya Vadiler & Balon', badge: '2 GÜN', accent: 'amber',  preferredCats: ['nature', 'landmark', 'experience'], limit: 6 },
    { id: 'konya-maneviyat',cityId: 'konya',    title: 'Konya Kültür & Maneviyat',  badge: '1 GÜN', accent: 'pink',   preferredCats: ['museum', 'landmark', 'culture'], limit: 5 },
    { id: 'antalya-kesif',  cityId: 'antalya',  title: 'Antalya Tarih & Doğa',      badge: '1 GÜN', accent: 'emerald',preferredCats: ['landmark', 'nature', 'park'], limit: 5 },
  ];

  const routes = blueprints
    .map(bp => {
      const city = cityMap.get(bp.cityId);
      if (!city) return null;
      const cityPlaces = places
        .filter(p => p.cityId === bp.cityId)
        // Aynı adlı duplicate kayıtları şablon rotada tekrarlama
        .filter((p, idx, arr) =>
          arr.findIndex(x => x.name.toLocaleLowerCase('tr') === p.name.toLocaleLowerCase('tr')) === idx
        )
        .sort((a, b) => {
          const aPref = bp.preferredCats.includes(a.category) ? 1 : 0;
          const bPref = bp.preferredCats.includes(b.category) ? 1 : 0;
          if (bPref !== aPref) return bPref - aPref;
          return (b.rating || 0) - (a.rating || 0);
        })
        .slice(0, bp.limit);

      if (cityPlaces.length === 0) return null;

      let approxKm = 0;
      for (let i = 1; i < cityPlaces.length; i++) {
        approxKm += haversineKm(
          cityPlaces[i - 1].lat, cityPlaces[i - 1].lng,
          cityPlaces[i].lat, cityPlaces[i].lng
        );
      }

      return {
        id: bp.id,
        cityId: bp.cityId,
        cityName: city.name,
        title: bp.title,
        badge: bp.badge,
        accent: bp.accent,
        image: cityPlaces.find(p => p.image)?.image || city.image,
        stopCount: cityPlaces.length,
        approxKm: Math.round(approxKm * 10) / 10,
        totalDuration: cityPlaces.reduce((s, p) => s + (p.duration || 60), 0),
        placeIds: cityPlaces.map(p => p.id),
        places: cityPlaces,
      };
    })
    .filter(Boolean);

  res.json({ routes });
});

// GET /api/places/search — Global arama ve filtreleme (şehir, ilçe, mekan, kategori, bütçe, yakınlık, etkinlik)
router.get('/search', (req, res) => {
  const {
    q = '',
    cityId,
    district,
    category,
    maxPrice,
    free,
    lat,
    lng,
    radiusKm,
    type = 'all', // 'all' | 'place' | 'event' | 'city'
    includePastEvents,
    limit = '60',
  } = req.query;

  const needle = String(q).trim().toLocaleLowerCase('tr');
  const maxLimit = Math.min(200, Math.max(1, parseInt(limit, 10) || 60));
  const userLat = lat !== undefined && lat !== '' ? parseFloat(lat) : null;
  const userLng = lng !== undefined && lng !== '' ? parseFloat(lng) : null;
  const maxRadius = radiusKm !== undefined && radiusKm !== '' ? parseFloat(radiusKm) : null;
  const hasGeo = Number.isFinite(userLat) && Number.isFinite(userLng);

  const cities = getEnrichedCities();
  const matchedCities = (type === 'all' || type === 'city')
    ? cities.filter(c => {
        if (cityId && cityId !== 'all' && c.id !== cityId) return false;
        if (!needle) return false;
        return (
          c.name.toLocaleLowerCase('tr').includes(needle) ||
          (c.region && c.region.toLocaleLowerCase('tr').includes(needle)) ||
          (c.plateCode && c.plateCode === needle)
        );
      }).slice(0, 15)
    : [];

  let matchedPlaces = [];
  if (type === 'all' || type === 'place') {
    let list = getNormalizedPlaces();

    if (cityId && cityId !== 'all') {
      const city = cities.find(c => c.id === cityId);
      if (city?.isTour && Array.isArray(city.cityIds)) {
        const set = new Set(city.cityIds);
        list = list.filter(p => set.has(p.cityId));
      } else {
        list = list.filter(p => p.cityId === cityId);
      }
    }
    if (district && district.trim()) {
      const dNeedle = district.trim().toLocaleLowerCase('tr');
      list = list.filter(p =>
        (p.district && p.district.toLocaleLowerCase('tr').includes(dNeedle)) ||
        (p.address && p.address.toLocaleLowerCase('tr').includes(dNeedle))
      );
    }
    if (category && category !== 'all') {
      list = list.filter(p => p.category === category);
    }
    if (free === '1' || free === 'true') {
      list = list.filter(p => p.priceLevel === 0 || parsePriceNumber(p.price?.adult) === 0);
    }
    if (maxPrice !== undefined && maxPrice !== '') {
      const mp = parseInt(maxPrice, 10);
      if (!Number.isNaN(mp)) {
        // 0-3 ise priceLevel, daha büyükse TL tutarı olarak değerlendir
        if (mp <= 3) list = list.filter(p => (p.priceLevel ?? 0) <= mp);
        else list = list.filter(p => parsePriceNumber(p.price?.adult) <= mp);
      }
    }
    if (needle) {
      list = list.filter(p =>
        [p.name, p.cityName, p.district, p.address, p.description, p.category, ...(p.tags || [])]
          .filter(Boolean)
          .some(s => String(s).toLocaleLowerCase('tr').includes(needle))
      );
    }
    if (hasGeo) {
      list = list
        .filter(p => typeof p.lat === 'number' && typeof p.lng === 'number')
        .map(p => ({
          ...p,
          distanceKm: Math.round(haversineKm(userLat, userLng, p.lat, p.lng) * 10) / 10,
        }))
        .filter(p => (Number.isFinite(maxRadius) ? p.distanceKm <= maxRadius : true))
        .sort((a, b) => a.distanceKm - b.distanceKm);
    } else {
      list.sort((a, b) => (b.rating || 0) - (a.rating || 0));
    }
    matchedPlaces = list.slice(0, maxLimit);
  }

  let matchedEvents = [];
  if (type === 'all' || type === 'event') {
    let evs = getNormalizedEvents().filter(e => e.status !== 'unpublished');
    if (includePastEvents !== '1' && includePastEvents !== 'true') {
      evs = evs.filter(e => e.status === 'active');
    }
    if (cityId && cityId !== 'all') {
      evs = evs.filter(e => e.cityId === cityId);
    }
    if (category && category !== 'all') {
      evs = evs.filter(e => e.category === category);
    }
    if (free === '1' || free === 'true') {
      evs = evs.filter(e => e.price?.isFree === true || (e.price?.from ?? 0) === 0);
    }
    if (needle) {
      evs = evs.filter(e =>
        [e.name, e.subtitle, e.description, e.venueName, e.cityName, e.district, ...(e.tags || [])]
          .filter(Boolean)
          .some(s => String(s).toLocaleLowerCase('tr').includes(needle))
      );
    }
    if (hasGeo) {
      evs = evs
        .filter(e => typeof e.lat === 'number' && typeof e.lng === 'number')
        .map(e => ({
          ...e,
          distanceKm: Math.round(haversineKm(userLat, userLng, e.lat, e.lng) * 10) / 10,
        }))
        .filter(e => (Number.isFinite(maxRadius) ? e.distanceKm <= maxRadius : true))
        .sort((a, b) => a.distanceKm - b.distanceKm);
    }
    matchedEvents = evs.slice(0, maxLimit);
  }

  res.json({
    query: q,
    cities: matchedCities,
    places: matchedPlaces,
    events: matchedEvents,
    totals: {
      cities: matchedCities.length,
      places: matchedPlaces.length,
      events: matchedEvents.length,
    },
  });
});

// GET /api/places/item/:id — Tekil mekan detayı
router.get('/item/:id', (req, res) => {
  const idParam = req.params.id;
  const places = getNormalizedPlaces();
  const found = places.find(p => String(p.id) === String(idParam));
  if (!found) return res.status(404).json({ error: 'Mekân bulunamadı' });
  res.json(found);
});

// GET /api/places/:cityId/categories — Şehirdeki kategoriler
router.get('/:cityId/categories', (req, res) => {
  const { cityId } = req.params;
  const cities = getEnrichedCities();
  const city = cities.find(c => c.id === cityId);
  let cityPlaces = getNormalizedPlaces();
  if (city?.isTour && Array.isArray(city.cityIds)) {
    const set = new Set(city.cityIds);
    cityPlaces = cityPlaces.filter(p => set.has(p.cityId));
  } else {
    cityPlaces = cityPlaces.filter(p => p.cityId === cityId);
  }
  const categories = [...new Set(cityPlaces.map(p => p.category))];
  res.json(categories);
});

// GET /api/places/:cityId/districts — Şehirdeki bilinen ilçeler
router.get('/:cityId/districts', (req, res) => {
  const { cityId } = req.params;
  const cityPlaces = getNormalizedPlaces().filter(p => p.cityId === cityId);
  const districts = [...new Set(cityPlaces.map(p => p.district).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'tr')
  );
  res.json(districts);
});

// GET /api/places/:cityId — Şehrin (veya turun) mekanları
router.get('/:cityId', (req, res) => {
  const { cityId } = req.params;
  const { category, maxPrice, tags, district, free, q, sort } = req.query;

  const cities = getEnrichedCities();
  const city = cities.find(c => c.id === cityId);
  let filtered = getNormalizedPlaces();

  if (city?.isTour && Array.isArray(city.cityIds)) {
    const set = new Set(city.cityIds);
    filtered = filtered.filter(p => set.has(p.cityId));
  } else {
    filtered = filtered.filter(p => p.cityId === cityId);
  }

  if (category && category !== 'all') {
    filtered = filtered.filter(p => p.category === category);
  }

  if (district && district !== 'all') {
    const dn = district.toLocaleLowerCase('tr');
    filtered = filtered.filter(p => p.district && p.district.toLocaleLowerCase('tr') === dn);
  }

  if (free === '1' || free === 'true') {
    filtered = filtered.filter(p => p.priceLevel === 0 || parsePriceNumber(p.price?.adult) === 0);
  }

  if (maxPrice !== undefined && maxPrice !== '') {
    const mp = parseInt(maxPrice, 10);
    if (!Number.isNaN(mp)) {
      if (mp <= 3) filtered = filtered.filter(p => (p.priceLevel ?? 0) <= mp);
      else filtered = filtered.filter(p => parsePriceNumber(p.price?.adult) <= mp);
    }
  }

  if (tags) {
    const tagList = tags.split(',').map(s => s.trim()).filter(Boolean);
    filtered = filtered.filter(p =>
      Array.isArray(p.tags) && p.tags.some(t => tagList.includes(t))
    );
  }

  if (q && q.trim()) {
    const needle = q.trim().toLocaleLowerCase('tr');
    filtered = filtered.filter(p =>
      [p.name, p.description, p.address, p.district, ...(p.tags || [])]
        .filter(Boolean)
        .some(s => String(s).toLocaleLowerCase('tr').includes(needle))
    );
  }

  if (sort === 'rating') {
    filtered.sort((a, b) => (b.rating || 0) - (a.rating || 0));
  } else if (sort === 'duration') {
    filtered.sort((a, b) => (a.duration || 0) - (b.duration || 0));
  } else if (sort === 'price') {
    filtered.sort((a, b) => parsePriceNumber(a.price?.adult) - parsePriceNumber(b.price?.adult));
  }

  res.json({
    city: city || null,
    places: filtered,
    total: filtered.length,
  });
});

module.exports = router;
