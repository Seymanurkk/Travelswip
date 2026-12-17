const fs = require('fs');
const path = require('path');
const { getCachedPlaceImage } = require('./imageCache');

const DATA_DIR = path.join(__dirname, '..', 'data');
const CITIES_FILE = path.join(DATA_DIR, 'cities.json');
const PLACES_FILE = path.join(DATA_DIR, 'places.json');
const EVENTS_FILE = path.join(DATA_DIR, 'events.json');
const USERS_FILE = path.join(DATA_DIR, 'users.json');

// Türkiye 81 il + Kapadokya bölgesi için resmi coğrafi bölge, plaka ve merkez koordinatları
const PROVINCE_META = {
  adana:          { plate: '01', region: 'Akdeniz',           lat: 37.0000, lng: 35.3213 },
  adiyaman:       { plate: '02', region: 'Güneydoğu Anadolu', lat: 37.7648, lng: 38.2786 },
  afyonkarahisar: { plate: '03', region: 'Ege',               lat: 38.7507, lng: 30.5567 },
  agri:           { plate: '04', region: 'Doğu Anadolu',      lat: 39.7191, lng: 43.0503 },
  amasya:         { plate: '05', region: 'Karadeniz',         lat: 40.6499, lng: 35.8353 },
  ankara:         { plate: '06', region: 'İç Anadolu',        lat: 39.9334, lng: 32.8597 },
  antalya:        { plate: '07', region: 'Akdeniz',           lat: 36.8969, lng: 30.7133 },
  artvin:         { plate: '08', region: 'Karadeniz',         lat: 41.1828, lng: 41.8183 },
  aydin:          { plate: '09', region: 'Ege',               lat: 37.8560, lng: 27.8416 },
  balikesir:      { plate: '10', region: 'Marmara',           lat: 39.6484, lng: 27.8826 },
  bilecik:        { plate: '11', region: 'Marmara',           lat: 40.1451, lng: 29.9799 },
  bingol:         { plate: '12', region: 'Doğu Anadolu',      lat: 38.8855, lng: 40.4966 },
  bitlis:         { plate: '13', region: 'Doğu Anadolu',      lat: 38.4006, lng: 42.1095 },
  bolu:           { plate: '14', region: 'Karadeniz',         lat: 40.7350, lng: 31.6061 },
  burdur:         { plate: '15', region: 'Akdeniz',           lat: 37.7203, lng: 30.2908 },
  bursa:          { plate: '16', region: 'Marmara',           lat: 40.1885, lng: 29.0610 },
  canakkale:      { plate: '17', region: 'Marmara',           lat: 40.1553, lng: 26.4142 },
  cankiri:        { plate: '18', region: 'İç Anadolu',        lat: 40.6013, lng: 33.6134 },
  corum:          { plate: '19', region: 'Karadeniz',         lat: 40.5506, lng: 34.9556 },
  denizli:        { plate: '20', region: 'Ege',               lat: 37.7765, lng: 29.0864 },
  diyarbakir:     { plate: '21', region: 'Güneydoğu Anadolu', lat: 37.9144, lng: 40.2306 },
  edirne:         { plate: '22', region: 'Marmara',           lat: 41.6818, lng: 26.5623 },
  elazig:         { plate: '23', region: 'Doğu Anadolu',      lat: 38.6810, lng: 39.2264 },
  erzincan:       { plate: '24', region: 'Doğu Anadolu',      lat: 39.7500, lng: 39.5000 },
  erzurum:        { plate: '25', region: 'Doğu Anadolu',      lat: 39.9043, lng: 41.2679 },
  eskisehir:      { plate: '26', region: 'İç Anadolu',        lat: 39.7767, lng: 30.5206 },
  gaziantep:      { plate: '27', region: 'Güneydoğu Anadolu', lat: 37.0662, lng: 37.3833 },
  giresun:        { plate: '28', region: 'Karadeniz',         lat: 40.9128, lng: 38.3895 },
  gumushane:      { plate: '29', region: 'Karadeniz',         lat: 40.4603, lng: 39.4814 },
  hakkari:        { plate: '30', region: 'Doğu Anadolu',      lat: 37.5833, lng: 43.7333 },
  hatay:          { plate: '31', region: 'Akdeniz',           lat: 36.2023, lng: 36.1613 },
  isparta:        { plate: '32', region: 'Akdeniz',           lat: 37.7648, lng: 30.5566 },
  mersin:         { plate: '33', region: 'Akdeniz',           lat: 36.8121, lng: 34.6415 },
  istanbul:       { plate: '34', region: 'Marmara',           lat: 41.0082, lng: 28.9784 },
  izmir:          { plate: '35', region: 'Ege',               lat: 38.4237, lng: 27.1428 },
  kars:           { plate: '36', region: 'Doğu Anadolu',      lat: 40.6013, lng: 43.0975 },
  kastamonu:      { plate: '37', region: 'Karadeniz',         lat: 41.3887, lng: 33.7827 },
  kayseri:        { plate: '38', region: 'İç Anadolu',        lat: 38.7312, lng: 35.4787 },
  kirklareli:     { plate: '39', region: 'Marmara',           lat: 41.7333, lng: 27.2167 },
  kirsehir:       { plate: '40', region: 'İç Anadolu',        lat: 39.1425, lng: 34.1709 },
  kocaeli:        { plate: '41', region: 'Marmara',           lat: 40.8533, lng: 29.8815 },
  konya:          { plate: '42', region: 'İç Anadolu',        lat: 37.8746, lng: 32.4932 },
  kutahya:        { plate: '43', region: 'Ege',               lat: 39.4167, lng: 29.9833 },
  malatya:        { plate: '44', region: 'Doğu Anadolu',      lat: 38.3552, lng: 38.3095 },
  manisa:         { plate: '45', region: 'Ege',               lat: 38.6191, lng: 27.4289 },
  kahramanmaras:  { plate: '46', region: 'Akdeniz',           lat: 37.5858, lng: 36.9371 },
  mardin:         { plate: '47', region: 'Güneydoğu Anadolu', lat: 37.3212, lng: 40.7245 },
  mugla:          { plate: '48', region: 'Ege',               lat: 37.2153, lng: 28.3636 },
  mus:            { plate: '49', region: 'Doğu Anadolu',      lat: 38.7432, lng: 41.5064 },
  nevsehir:       { plate: '50', region: 'İç Anadolu',        lat: 38.6244, lng: 34.7239 },
  nigde:          { plate: '51', region: 'İç Anadolu',        lat: 37.9667, lng: 34.6833 },
  ordu:           { plate: '52', region: 'Karadeniz',         lat: 40.9839, lng: 37.8764 },
  rize:           { plate: '53', region: 'Karadeniz',         lat: 41.0201, lng: 40.5234 },
  sakarya:        { plate: '54', region: 'Marmara',           lat: 40.7569, lng: 30.3783 },
  samsun:         { plate: '55', region: 'Karadeniz',         lat: 41.2867, lng: 36.3300 },
  siirt:          { plate: '56', region: 'Güneydoğu Anadolu', lat: 37.9333, lng: 41.9500 },
  sinop:          { plate: '57', region: 'Karadeniz',         lat: 42.0231, lng: 35.1531 },
  sivas:          { plate: '58', region: 'İç Anadolu',        lat: 39.7477, lng: 37.0179 },
  tekirdag:       { plate: '59', region: 'Marmara',           lat: 40.9833, lng: 27.5167 },
  tokat:          { plate: '60', region: 'Karadeniz',         lat: 40.3167, lng: 36.5500 },
  trabzon:        { plate: '61', region: 'Karadeniz',         lat: 41.0027, lng: 39.7168 },
  tunceli:        { plate: '62', region: 'Doğu Anadolu',      lat: 39.1079, lng: 39.5401 },
  sanliurfa:      { plate: '63', region: 'Güneydoğu Anadolu', lat: 37.1591, lng: 38.7969 },
  usak:           { plate: '64', region: 'Ege',               lat: 38.6823, lng: 29.4082 },
  van:            { plate: '65', region: 'Doğu Anadolu',      lat: 38.4891, lng: 43.4089 },
  yozgat:         { plate: '66', region: 'İç Anadolu',        lat: 39.8181, lng: 34.8147 },
  zonguldak:      { plate: '67', region: 'Karadeniz',         lat: 41.4564, lng: 31.7987 },
  aksaray:        { plate: '68', region: 'İç Anadolu',        lat: 38.3687, lng: 34.0370 },
  bayburt:        { plate: '69', region: 'Karadeniz',         lat: 40.2552, lng: 40.2249 },
  karaman:        { plate: '70', region: 'İç Anadolu',        lat: 37.1759, lng: 33.2287 },
  kirikkale:      { plate: '71', region: 'İç Anadolu',        lat: 39.8468, lng: 33.5153 },
  batman:         { plate: '72', region: 'Güneydoğu Anadolu', lat: 37.8812, lng: 41.1351 },
  sirnak:         { plate: '73', region: 'Güneydoğu Anadolu', lat: 37.5164, lng: 42.4611 },
  bartin:         { plate: '74', region: 'Karadeniz',         lat: 41.6344, lng: 32.3375 },
  ardahan:        { plate: '75', region: 'Doğu Anadolu',      lat: 41.1105, lng: 42.7022 },
  igdir:          { plate: '76', region: 'Doğu Anadolu',      lat: 39.9237, lng: 44.0450 },
  yalova:         { plate: '77', region: 'Marmara',           lat: 40.6500, lng: 29.2667 },
  karabuk:        { plate: '78', region: 'Karadeniz',         lat: 41.2061, lng: 32.6204 },
  kilis:          { plate: '79', region: 'Güneydoğu Anadolu', lat: 36.7184, lng: 37.1212 },
  osmaniye:       { plate: '80', region: 'Akdeniz',           lat: 37.0742, lng: 36.2478 },
  duzce:          { plate: '81', region: 'Karadeniz',         lat: 40.8438, lng: 31.1565 },
  kapadokya:      { plate: '50', region: 'İç Anadolu',        lat: 38.6431, lng: 34.8289, isRegion: true },
};

const TARGET_PLACE_CATEGORIES = [
  'landmark', 'museum', 'nature', 'beach', 'viewpoint', 'photo',
  'romantic', 'activity', 'entertainment', 'culture', 'food',
  'daytrip', 'hiking', 'park', 'gallery', 'experience', 'shopping',
];

function readJsonSafe(filePath, fallback = []) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (err) {
    console.error(`[dataStore] Failed to read ${filePath}:`, err.message);
    return fallback;
  }
}

function writeJsonSafe(filePath, data) {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

const cache = {
  cities: readJsonSafe(CITIES_FILE, []),
  places: readJsonSafe(PLACES_FILE, []),
  events: readJsonSafe(EVENTS_FILE, []),
};

function reloadAll() {
  cache.cities = readJsonSafe(CITIES_FILE, []);
  cache.places = readJsonSafe(PLACES_FILE, []);
  cache.events = readJsonSafe(EVENTS_FILE, []);
  return cache;
}

function getCitiesRaw() { return cache.cities; }
function getPlacesRaw() { return cache.places; }
function getEventsRaw() { return cache.events; }

function saveCities(nextCities) {
  cache.cities = nextCities;
  writeJsonSafe(CITIES_FILE, nextCities);
}

function savePlaces(nextPlaces) {
  cache.places = nextPlaces;
  writeJsonSafe(PLACES_FILE, nextPlaces);
}

function saveEvents(nextEvents) {
  cache.events = nextEvents;
  writeJsonSafe(EVENTS_FILE, nextEvents);
}

function getUsers() {
  return readJsonSafe(USERS_FILE, []);
}

function saveUsers(users) {
  writeJsonSafe(USERS_FILE, users);
}

function haversineKm(lat1, lng1, lat2, lng2) {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function extractDistrictFromAddress(address) {
  if (!address || typeof address !== 'string') return null;
  const parts = address.split(',').map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    const last = parts[parts.length - 1];
    if (last.includes('/')) {
      return last.split('/')[0].trim() || null;
    }
    return last.length <= 30 ? last : null;
  }
  return null;
}

function buildGoogleMapsPlaceUrl(lat, lng, name) {
  if (typeof lat === 'number' && typeof lng === 'number') {
    return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  }
  if (name) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(name)}`;
  }
  return null;
}

function isRealPlacePhoto(imageUrl) {
  if (typeof imageUrl !== 'string') return false;
  const trimmed = imageUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/generated-places/')) return false;
  if (trimmed.includes('photo-1502602898657')) return false;
  return trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/');
}

function normalizePlace(place) {
  const district = place.district || extractDistrictFromAddress(place.address);
  const openHours =
    place.openHours ||
    (place.openTime && place.closeTime ? `${place.openTime}-${place.closeTime}` : null);
  const googleMapsUrl =
    place.googleMapsUrl || buildGoogleMapsPlaceUrl(place.lat, place.lng, place.name);

  // Image priority:
  // 1. Existing real place photo
  // 2. Cached Gemini generated image (by placeId)
  // 3. Fallback (handled by client if empty)
  let resolvedImage = place.image || '';
  let imageSource = 'fallback';
  let isAiGenerated = false;
  let hasRealPhoto = false;
  let imageMeta = null;

  if (isRealPlacePhoto(place.image)) {
    resolvedImage = place.image;
    imageSource = 'real';
    isAiGenerated = false;
    hasRealPhoto = true;
  } else {
    const cachedAi = getCachedPlaceImage(place.id);
    if (cachedAi) {
      resolvedImage = cachedAi.url;
      imageSource = 'gemini';
      isAiGenerated = true;
      hasRealPhoto = false;
      imageMeta = {
        model: cachedAi.model || null,
        createdAt: cachedAi.createdAt || null,
        aspectRatio: cachedAi.aspectRatio || null,
        imageSize: cachedAi.imageSize || null,
      };
    }
  }

  const missingFields = [];
  if (!resolvedImage) missingFields.push('image');
  else if (!hasRealPhoto) missingFields.push('real_photo');
  if (!place.address) missingFields.push('address');
  if (place.lat == null || place.lng == null) missingFields.push('coordinates');
  if (!openHours) missingFields.push('openHours');
  if (!district) missingFields.push('district');
  if (!place.lastVerifiedAt) missingFields.push('lastVerifiedAt');

  const verificationStatus =
    place.verificationStatus ||
    (missingFields.length === 0 ? 'verified' : 'needs_verification');

  return {
    ...place,
    image: resolvedImage,
    imageSource,
    isAiGenerated,
    hasRealPhoto,
    imageMeta,
    district,
    openHours,
    googleMapsUrl,
    ticketInfo:
      place.ticketInfo ||
      (place.museumCardValid
        ? 'Müzekart geçerlidir (300 TL/yıl).'
        : place.price?.adult
        ? `Yetişkin: ${place.price.adult}`
        : null),
    phone: place.phone || null,
    website: place.website || null,
    osmId: place.osmId || null,
    osmUrl: place.osmUrl || null,
    osmAddress: place.osmAddress || null,
    openingHoursOsm: place.openingHoursOsm || null,
    historicalInfo: place.historicalInfo || null,
    wikipediaUrl: place.wikipediaUrl || null,
    priceSource: place.priceSource || null,
    reservationUrl: place.reservationUrl || null,
    dataSource: place.dataSource || 'local_catalog',
    lastVerifiedAt: place.lastVerifiedAt || null,
    verificationStatus,
    missingFields,
  };
}

function normalizeEvent(event) {
  const now = new Date();
  const endsAtDate = event.endsAt ? new Date(event.endsAt) : null;
  const isExpired = !!(endsAtDate && endsAtDate < now);
  const district = event.district || extractDistrictFromAddress(event.venueAddress);
  const googleMapsUrl =
    event.googleMapsUrl ||
    buildGoogleMapsPlaceUrl(event.lat, event.lng, event.venueName || event.name);

  const missingFields = [];
  if (!event.image) missingFields.push('image');
  if (!event.ticketUrl && !event.reservationUrl) missingFields.push('ticketUrl');
  if (!event.source && !event.organizer) missingFields.push('source');
  if (!event.lastUpdatedAt) missingFields.push('lastUpdatedAt');

  const verificationStatus =
    event.verificationStatus ||
    (event.source && event.lastUpdatedAt ? 'verified' : 'unverified');

  return {
    ...event,
    type: 'event',
    district,
    googleMapsUrl,
    ticketUrl: event.ticketUrl || event.reservationUrl || null,
    priceBenchmark: event.priceBenchmark || null,
    source: event.source || event.organizer || 'Doğrulanmamış katalog kaydı',
    lastUpdatedAt: event.lastUpdatedAt || null,
    verificationStatus,
    isExpired,
    isPublished: event.isPublished !== false,
    missingFields,
  };
}

function enrichCity(city, placeCounts, activeEventCounts, totalEventCounts, cityCategories) {
  const meta = PROVINCE_META[city.id] || {};
  let placeCount = placeCounts[city.id] || 0;
  let activeEventCount = activeEventCounts[city.id] || 0;
  let totalEventCount = totalEventCounts[city.id] || 0;
  let categories = Array.from(cityCategories[city.id] || []);

  if (city.isTour && Array.isArray(city.cityIds)) {
    placeCount = city.cityIds.reduce((sum, id) => sum + (placeCounts[id] || 0), 0);
    activeEventCount = city.cityIds.reduce((sum, id) => sum + (activeEventCounts[id] || 0), 0);
    totalEventCount = city.cityIds.reduce((sum, id) => sum + (totalEventCounts[id] || 0), 0);
    const catSet = new Set();
    for (const id of city.cityIds) {
      for (const c of cityCategories[id] || []) catSet.add(c);
    }
    categories = Array.from(catSet);
  }

  return {
    ...city,
    plateCode: city.plateCode || meta.plate || null,
    region: city.region || meta.region || (city.isTour ? 'Tur Rotası' : 'Türkiye'),
    lat: city.lat ?? meta.lat ?? null,
    lng: city.lng ?? meta.lng ?? null,
    isRegion: Boolean(meta.isRegion),
    placeCount,
    activeEventCount,
    totalEventCount,
    categories,
    hasPlaces: placeCount > 0,
  };
}

function getEnrichedCities() {
  const now = new Date();
  const placeCounts = {};
  const cityCategories = {};
  for (const p of cache.places) {
    placeCounts[p.cityId] = (placeCounts[p.cityId] || 0) + 1;
    if (!cityCategories[p.cityId]) cityCategories[p.cityId] = new Set();
    if (p.category) cityCategories[p.cityId].add(p.category);
  }

  const activeEventCounts = {};
  const totalEventCounts = {};
  for (const e of cache.events) {
    if (e.isPublished === false) continue;
    totalEventCounts[e.cityId] = (totalEventCounts[e.cityId] || 0) + 1;
    if (e.endsAt && new Date(e.endsAt) >= now) {
      activeEventCounts[e.cityId] = (activeEventCounts[e.cityId] || 0) + 1;
    }
  }

  return cache.cities.map((c) =>
    enrichCity(c, placeCounts, activeEventCounts, totalEventCounts, cityCategories)
  );
}

function getCoverageReport() {
  const enrichedCities = getEnrichedCities();
  const normalizedPlaces = cache.places.map(normalizePlace);
  const normalizedEvents = cache.events.map(normalizeEvent);

  const seenPlaceKey = new Map();
  const duplicatePlaces = [];
  for (const p of normalizedPlaces) {
    const key = `${p.cityId}::${String(p.name || '').trim().toLowerCase()}`;
    if (seenPlaceKey.has(key)) {
      duplicatePlaces.push({
        key,
        cityId: p.cityId,
        name: p.name,
        ids: [seenPlaceKey.get(key), p.id],
      });
    } else {
      seenPlaceKey.set(key, p.id);
    }
  }

  const provinces = enrichedCities
    .filter((c) => !c.isTour && !c.isRegion)
    .map((c) => {
      const cityPlaces = normalizedPlaces.filter((p) => p.cityId === c.id);
      const missingImages = cityPlaces.filter((p) => !p.image).length;
      const needsVerification = cityPlaces.filter(
        (p) => p.verificationStatus !== 'verified'
      ).length;
      const presentCategories = [...new Set(cityPlaces.map((p) => p.category).filter(Boolean))];
      return {
        id: c.id,
        name: c.name,
        plateCode: c.plateCode,
        region: c.region,
        placeCount: c.placeCount,
        activeEventCount: c.activeEventCount,
        totalEventCount: c.totalEventCount,
        categories: presentCategories,
        missingImageCount: missingImages,
        needsVerificationCount: needsVerification,
        status:
          c.placeCount >= 10
            ? 'rich'
            : c.placeCount > 0
            ? 'partial'
            : 'empty',
      };
    })
    .sort((a, b) => (a.plateCode || '99').localeCompare(b.plateCode || '99'));

  const provincesWithPlaces = provinces.filter((p) => p.placeCount > 0).length;
  const emptyProvinces = provinces.filter((p) => p.placeCount === 0);
  const activeEvents = normalizedEvents.filter((e) => !e.isExpired && e.isPublished);
  const expiredEvents = normalizedEvents.filter((e) => e.isExpired);

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalProvinces: provinces.length,
      provincesWithPlaces,
      provincesWithoutPlaces: emptyProvinces.length,
      coveragePercent: Math.round((provincesWithPlaces / Math.max(provinces.length, 1)) * 100),
      totalPlaces: normalizedPlaces.length,
      placesMissingImage: normalizedPlaces.filter((p) => !p.image).length,
      placesMissingOpenHours: normalizedPlaces.filter((p) => !p.openHours).length,
      placesNeedsVerification: normalizedPlaces.filter((p) => p.verificationStatus !== 'verified').length,
      duplicatePlaceCount: duplicatePlaces.length,
      totalEvents: normalizedEvents.length,
      activeEvents: activeEvents.length,
      expiredEvents: expiredEvents.length,
      unverifiedEvents: normalizedEvents.filter((e) => e.verificationStatus !== 'verified').length,
    },
    duplicatePlaces,
    targetCategories: TARGET_PLACE_CATEGORIES,
    provinces,
  };
}

module.exports = {
  PROVINCE_META,
  TARGET_PLACE_CATEGORIES,
  reloadAll,
  getCitiesRaw,
  getPlacesRaw,
  getEventsRaw,
  saveCities,
  savePlaces,
  saveEvents,
  getUsers,
  saveUsers,
  haversineKm,
  normalizePlace,
  normalizeEvent,
  getEnrichedCities,
  getCoverageReport,
  buildGoogleMapsPlaceUrl,
};
