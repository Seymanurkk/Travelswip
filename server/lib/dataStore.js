const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CITIES_FILE = path.join(DATA_DIR, 'cities.json');
const PLACES_FILE = path.join(DATA_DIR, 'places.json');
const EVENTS_FILE = path.join(DATA_DIR, 'events.json');

const RECOMMENDED_PLACE_CATEGORIES = [
  'landmark',
  'museum',
  'nature',
  'park',
  'culture',
  'food',
  'gallery',
  'experience',
  'shopping',
];

let citiesCache = null;
let placesCache = null;
let eventsCache = null;

function readJson(filePath, fallback = []) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (e) {
    console.error(`[dataStore] Failed to read ${path.basename(filePath)}:`, e.message);
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function ensureLoaded() {
  if (!citiesCache) citiesCache = readJson(CITIES_FILE, []);
  if (!placesCache) placesCache = readJson(PLACES_FILE, []);
  if (!eventsCache) eventsCache = readJson(EVENTS_FILE, []);
}

function reloadAll() {
  citiesCache = readJson(CITIES_FILE, []);
  placesCache = readJson(PLACES_FILE, []);
  eventsCache = readJson(EVENTS_FILE, []);
}

function extractDistrict(address, cityName) {
  if (!address || typeof address !== 'string') return null;
  const parts = address.split(',').map(s => s.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  const last = parts[parts.length - 1];
  if (cityName && last.toLocaleLowerCase('tr') === cityName.toLocaleLowerCase('tr') && parts.length >= 2) {
    return parts[parts.length - 2];
  }
  if (parts.length >= 2) return last;
  return null;
}

function buildMapsUrl(lat, lng, name) {
  if (typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)) {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  if (name) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;
  }
  return null;
}

function enrichPlace(p, cityMap) {
  const city = cityMap.get(p.cityId);
  const district = p.district || extractDistrict(p.address, city?.name) || null;
  const mapsUrl = p.mapsUrl || buildMapsUrl(p.lat, p.lng, p.name);
  const missingFields = [];
  if (!p.image) missingFields.push('image');
  if (!district) missingFields.push('district');
  if (!p.source) missingFields.push('source');
  if (!p.verifiedAt) missingFields.push('verifiedAt');

  return {
    ...p,
    cityName: city?.name || p.cityId,
    district,
    mapsUrl,
    bookingUrl: p.bookingUrl || null,
    source: p.source || null,
    verifiedAt: p.verifiedAt || null,
    verificationStatus: p.verifiedAt ? 'verified' : 'needs_verification',
    missingFields,
  };
}

function enrichEvent(e, cityMap) {
  const city = cityMap.get(e.cityId);
  const district = e.district || extractDistrict(e.venueAddress, city?.name) || null;
  const mapsUrl = e.mapsUrl || buildMapsUrl(e.lat, e.lng, e.venueName || e.name);
  const now = Date.now();
  const endsMs = e.endsAt ? new Date(e.endsAt).getTime() : 0;
  const isPast = !endsMs || endsMs < now;

  return {
    ...e,
    type: 'event',
    cityName: city?.name || e.cityId,
    district,
    mapsUrl,
    ticketUrl: e.ticketUrl || null,
    source: e.source || null,
    updatedAt: e.updatedAt || null,
    isPublished: e.isPublished !== false,
    isPast,
    verificationStatus: e.source && e.updatedAt ? 'verified' : 'unverified',
  };
}

function getCityMap() {
  ensureLoaded();
  return new Map(citiesCache.map(c => [c.id, c]));
}

function getRawCities() {
  ensureLoaded();
  return citiesCache;
}

function getCities() {
  ensureLoaded();
  const now = Date.now();
  const placeCounts = {};
  const placeCats = {};
  for (const p of placesCache) {
    placeCounts[p.cityId] = (placeCounts[p.cityId] || 0) + 1;
    if (!placeCats[p.cityId]) placeCats[p.cityId] = new Set();
    if (p.category) placeCats[p.cityId].add(p.category);
  }
  const activeEventCounts = {};
  const totalEventCounts = {};
  for (const e of eventsCache) {
    if (e.isPublished === false) continue;
    totalEventCounts[e.cityId] = (totalEventCounts[e.cityId] || 0) + 1;
    if (e.endsAt && new Date(e.endsAt).getTime() >= now) {
      activeEventCounts[e.cityId] = (activeEventCounts[e.cityId] || 0) + 1;
    }
  }

  return citiesCache.map(c => {
    if (c.isTour && Array.isArray(c.cityIds)) {
      const placeCount = c.cityIds.reduce((s, id) => s + (placeCounts[id] || 0), 0);
      const activeEventCount = c.cityIds.reduce((s, id) => s + (activeEventCounts[id] || 0), 0);
      const totalEventCount = c.cityIds.reduce((s, id) => s + (totalEventCounts[id] || 0), 0);
      return { ...c, placeCount, activeEventCount, totalEventCount, hasData: placeCount > 0 };
    }
    const placeCount = placeCounts[c.id] || 0;
    const activeEventCount = activeEventCounts[c.id] || 0;
    const totalEventCount = totalEventCounts[c.id] || 0;
    return {
      ...c,
      placeCount,
      activeEventCount,
      totalEventCount,
      categories: [...(placeCats[c.id] || [])],
      hasData: placeCount > 0,
    };
  });
}

function resolveTargetCityIds(cityId) {
  ensureLoaded();
  const city = citiesCache.find(c => c.id === cityId);
  if (city?.isTour && Array.isArray(city.cityIds)) {
    return new Set(city.cityIds);
  }
  return new Set([cityId]);
}

function getPlaces({ cityId } = {}) {
  ensureLoaded();
  const cityMap = getCityMap();
  let list = placesCache;
  if (cityId) {
    const targetIds = resolveTargetCityIds(cityId);
    list = list.filter(p => targetIds.has(p.cityId));
  }
  return list.map(p => enrichPlace(p, cityMap));
}

function getPlaceById(id) {
  ensureLoaded();
  const numId = Number(id);
  const found = placesCache.find(p => p.id === numId || String(p.id) === String(id));
  if (!found) return null;
  return enrichPlace(found, getCityMap());
}

function getEvents({ cityId, includeUnpublished = false } = {}) {
  ensureLoaded();
  const cityMap = getCityMap();
  let list = eventsCache;
  if (!includeUnpublished) {
    list = list.filter(e => e.isPublished !== false);
  }
  if (cityId) {
    const targetIds = resolveTargetCityIds(cityId);
    list = list.filter(e => targetIds.has(e.cityId));
  }
  return list.map(e => enrichEvent(e, cityMap));
}

function getCoverageReport() {
  ensureLoaded();
  const enrichedCities = getCities().filter(c => !c.isTour);
  const allPlaces = getPlaces();
  const allEvents = getEvents({ includeUnpublished: true });

  const placesByCity = {};
  for (const p of allPlaces) {
    if (!placesByCity[p.cityId]) placesByCity[p.cityId] = [];
    placesByCity[p.cityId].push(p);
  }

  const cityRows = enrichedCities.map(c => {
    const cPlaces = placesByCity[c.id] || [];
    const presentCats = [...new Set(cPlaces.map(p => p.category).filter(Boolean))];
    const missingCats = RECOMMENDED_PLACE_CATEGORIES.filter(cat => !presentCats.includes(cat));
    const missingImages = cPlaces.filter(p => !p.image).length;
    const unverifiedPlaces = cPlaces.filter(p => p.verificationStatus !== 'verified').length;

    return {
      id: c.id,
      name: c.name,
      placeCount: c.placeCount,
      activeEventCount: c.activeEventCount,
      totalEventCount: c.totalEventCount,
      categories: presentCats,
      missingCategories: missingCats,
      missingImages,
      unverifiedPlaces,
      status: c.placeCount >= 10 ? 'good' : c.placeCount > 0 ? 'partial' : 'missing',
    };
  });

  const coveredCount = cityRows.filter(r => r.placeCount > 0).length;
  const missingCount = cityRows.filter(r => r.placeCount === 0).length;
  const activeEventsTotal = allEvents.filter(e => e.isPublished && !e.isPast).length;
  const archivedEventsTotal = allEvents.filter(e => e.isPublished && e.isPast).length;

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalDestinations: cityRows.length,
      coveredDestinations: coveredCount,
      missingDestinations: missingCount,
      coveragePercent: Math.round((coveredCount / Math.max(1, cityRows.length)) * 100),
      totalPlaces: allPlaces.length,
      placesMissingImage: allPlaces.filter(p => !p.image).length,
      placesVerified: allPlaces.filter(p => p.verificationStatus === 'verified').length,
      placesNeedsVerification: allPlaces.filter(p => p.verificationStatus !== 'verified').length,
      totalEvents: allEvents.length,
      activeEvents: activeEventsTotal,
      archivedEvents: archivedEventsTotal,
      eventsVerified: allEvents.filter(e => e.verificationStatus === 'verified').length,
    },
    cities: cityRows,
  };
}

// ─── Admin Write Helpers (atomic, duplicate-safe) ───────────────

function addCity(payload) {
  ensureLoaded();
  const id = String(payload.id || '').trim().toLowerCase();
  if (!id || !/^[a-z0-9-]+$/.test(id)) throw new Error('Geçersiz şehir ID (sadece küçük harf, rakam, tire)');
  if (!payload.name || !payload.name.trim()) throw new Error('Şehir adı zorunlu');
  if (citiesCache.some(c => c.id === id)) throw new Error(`"${id}" ID'li şehir zaten mevcut`);

  const city = {
    id,
    name: payload.name.trim(),
    country: payload.country || 'Türkiye',
    emoji: payload.emoji || '🇹🇷',
    image: payload.image || '',
    description: payload.description || '',
  };
  citiesCache.push(city);
  writeJsonAtomic(CITIES_FILE, citiesCache);
  return city;
}

function addPlace(payload) {
  ensureLoaded();
  if (!payload.cityId || !citiesCache.some(c => c.id === payload.cityId)) {
    throw new Error('Geçerli bir şehir (cityId) seçilmeli');
  }
  if (!payload.name || !payload.name.trim()) throw new Error('Mekan adı zorunlu');
  const lat = Number(payload.lat);
  const lng = Number(payload.lng);
  if (Number.isNaN(lat) || Number.isNaN(lng)) throw new Error('Geçerli enlem/boylam (lat, lng) zorunlu');

  const duplicate = placesCache.find(
    p => p.cityId === payload.cityId && p.name.toLocaleLowerCase('tr') === payload.name.trim().toLocaleLowerCase('tr')
  );
  if (duplicate) throw new Error(`Bu şehirde "${payload.name}" zaten mevcut (ID: ${duplicate.id})`);

  const maxId = placesCache.reduce((m, p) => (typeof p.id === 'number' && p.id > m ? p.id : m), 0);
  const nextId = maxId + 1;

  const newPlace = {
    id: nextId,
    cityId: payload.cityId,
    district: payload.district || '',
    name: payload.name.trim(),
    category: payload.category || 'landmark',
    tags: Array.isArray(payload.tags)
      ? payload.tags
      : String(payload.tags || '').split(',').map(s => s.trim()).filter(Boolean),
    rating: Number(payload.rating) || 4.5,
    priceLevel: Number.isFinite(Number(payload.priceLevel)) ? Number(payload.priceLevel) : 0,
    duration: Number(payload.duration) || 60,
    image: payload.image || '',
    secondaryImage: payload.secondaryImage || '',
    atmosphereImage: payload.atmosphereImage || '',
    description: payload.description || '',
    address: payload.address || '',
    lat,
    lng,
    openHours: `${payload.openTime || '09:00'}-${payload.closeTime || '18:00'}`,
    openTime: payload.openTime || '09:00',
    closeTime: payload.closeTime || '18:00',
    bestTime: payload.bestTime || 'morning',
    price: payload.price && typeof payload.price === 'object'
      ? payload.price
      : { student: 'Ücretsiz', adult: 'Ücretsiz', tourist: 'Ücretsiz' },
    museumCardValid: Boolean(payload.museumCardValid),
    whyVisit: Array.isArray(payload.whyVisit)
      ? payload.whyVisit
      : String(payload.whyVisit || '').split('\n').map(s => s.trim()).filter(Boolean),
    story: payload.story || '',
    visitTip: payload.visitTip || '',
    bookingUrl: payload.bookingUrl || '',
    source: payload.source || 'admin_panel',
    verifiedAt: payload.verified ? new Date().toISOString() : null,
  };

  placesCache.push(newPlace);
  writeJsonAtomic(PLACES_FILE, placesCache);
  return enrichPlace(newPlace, getCityMap());
}

function updatePlace(id, patch) {
  ensureLoaded();
  const idx = placesCache.findIndex(p => p.id === Number(id) || String(p.id) === String(id));
  if (idx === -1) throw new Error('Mekan bulunamadı');

  const current = placesCache[idx];
  const updated = { ...current };

  const allowed = [
    'name', 'cityId', 'district', 'category', 'tags', 'rating', 'priceLevel', 'duration',
    'image', 'secondaryImage', 'atmosphereImage', 'description', 'address', 'lat', 'lng',
    'openTime', 'closeTime', 'openHours', 'bestTime', 'price', 'museumCardValid',
    'whyVisit', 'story', 'visitTip', 'bookingUrl', 'source', 'verifiedAt',
  ];

  for (const key of allowed) {
    if (patch[key] !== undefined) {
      if (key === 'lat' || key === 'lng' || key === 'duration' || key === 'rating' || key === 'priceLevel') {
        const num = Number(patch[key]);
        if (!Number.isNaN(num)) updated[key] = num;
      } else if (key === 'tags' && typeof patch[key] === 'string') {
        updated.tags = patch[key].split(',').map(s => s.trim()).filter(Boolean);
      } else if (key === 'whyVisit' && typeof patch[key] === 'string') {
        updated.whyVisit = patch[key].split('\n').map(s => s.trim()).filter(Boolean);
      } else {
        updated[key] = patch[key];
      }
    }
  }
  if (patch.verified === true) updated.verifiedAt = new Date().toISOString();
  if (patch.verified === false) updated.verifiedAt = null;
  if (patch.openTime || patch.closeTime) {
    updated.openHours = `${updated.openTime || '09:00'}-${updated.closeTime || '18:00'}`;
  }

  placesCache[idx] = updated;
  writeJsonAtomic(PLACES_FILE, placesCache);
  return enrichPlace(updated, getCityMap());
}

function addEvent(payload) {
  ensureLoaded();
  if (!payload.cityId || !citiesCache.some(c => c.id === payload.cityId)) {
    throw new Error('Geçerli bir şehir (cityId) seçilmeli');
  }
  if (!payload.name || !payload.name.trim()) throw new Error('Etkinlik adı zorunlu');
  if (!payload.startsAt || !payload.endsAt) throw new Error('Başlangıç ve bitiş tarihi zorunlu');

  const slug = `${payload.cityId}-${payload.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32)}-${Date.now().toString(36)}`;
  const id = payload.id ? String(payload.id).trim() : slug;
  if (eventsCache.some(e => e.id === id)) throw new Error(`"${id}" ID'li etkinlik zaten mevcut`);

  const startMs = new Date(payload.startsAt).getTime();
  const endMs = new Date(payload.endsAt).getTime();
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    throw new Error('Geçersiz tarih aralığı (bitiş başlangıçtan önce olamaz)');
  }

  const newEvent = {
    id,
    cityId: payload.cityId,
    district: payload.district || '',
    type: 'event',
    category: payload.category || 'concert',
    name: payload.name.trim(),
    subtitle: payload.subtitle || '',
    description: payload.description || '',
    tags: Array.isArray(payload.tags)
      ? payload.tags
      : String(payload.tags || '').split(',').map(s => s.trim()).filter(Boolean),
    image: payload.image || '',
    startsAt: payload.startsAt,
    endsAt: payload.endsAt,
    duration: Number(payload.duration) || Math.max(30, Math.round((endMs - startMs) / 60000)),
    venueName: payload.venueName || '',
    venueAddress: payload.venueAddress || '',
    lat: Number(payload.lat) || 0,
    lng: Number(payload.lng) || 0,
    price: {
      from: Number(payload.priceFrom) || 0,
      currency: 'TRY',
      isFree: Boolean(payload.isFree || Number(payload.priceFrom) === 0),
    },
    organizer: payload.organizer || '',
    ticketUrl: payload.ticketUrl || '',
    source: payload.source || 'admin_panel',
    updatedAt: new Date().toISOString(),
    isPublished: payload.isPublished !== false,
    isFeatured: Boolean(payload.isFeatured),
    popularity: Number(payload.popularity) || 70,
    rating: Number(payload.rating) || 4.5,
  };

  eventsCache.push(newEvent);
  writeJsonAtomic(EVENTS_FILE, eventsCache);
  return enrichEvent(newEvent, getCityMap());
}

function updateEvent(id, patch) {
  ensureLoaded();
  const idx = eventsCache.findIndex(e => String(e.id) === String(id));
  if (idx === -1) throw new Error('Etkinlik bulunamadı');

  const updated = { ...eventsCache[idx] };
  const allowed = [
    'name', 'subtitle', 'cityId', 'district', 'category', 'description', 'image',
    'startsAt', 'endsAt', 'duration', 'venueName', 'venueAddress', 'lat', 'lng',
    'organizer', 'ticketUrl', 'source', 'isPublished', 'isFeatured', 'popularity',
  ];
  for (const key of allowed) {
    if (patch[key] !== undefined) updated[key] = patch[key];
  }
  if (patch.priceFrom !== undefined || patch.isFree !== undefined) {
    const from = patch.priceFrom !== undefined ? Number(patch.priceFrom) : (updated.price?.from || 0);
    const isFree = patch.isFree !== undefined ? Boolean(patch.isFree) : from === 0;
    updated.price = { from, currency: 'TRY', isFree };
  }
  updated.updatedAt = new Date().toISOString();

  eventsCache[idx] = updated;
  writeJsonAtomic(EVENTS_FILE, eventsCache);
  return enrichEvent(updated, getCityMap());
}

module.exports = {
  getCities,
  getRawCities,
  getPlaces,
  getPlaceById,
  getEvents,
  getCoverageReport,
  reloadAll,
  addCity,
  addPlace,
  updatePlace,
  addEvent,
  updateEvent,
  RECOMMENDED_PLACE_CATEGORIES,
};
