// Merkezi veri yönetimi, şema normalizasyonu, 81 il kapsama raporu ve güvenli atomik yazma katmanı.
// Mevcut cities.json, places.json ve events.json verilerini silmeden ve sahte veri üretmeden yönetir.

const fs = require('fs');
const path = require('path');
const {
  PROVINCE_META,
  REGIONS,
  TARGET_PLACE_CATEGORIES,
  TARGET_EVENT_CATEGORIES,
} = require('./turkeyProvinces');

const DATA_DIR = path.join(__dirname, '..', 'data');
const BACKUP_DIR = path.join(DATA_DIR, '.backups');

const FILES = {
  cities: path.join(DATA_DIR, 'cities.json'),
  places: path.join(DATA_DIR, 'places.json'),
  events: path.join(DATA_DIR, 'events.json'),
  users:  path.join(DATA_DIR, 'users.json'),
};

let cache = {
  cities: null,
  places: null,
  events: null,
  users:  null,
};

function readJson(key, fallback = []) {
  if (cache[key]) return cache[key];
  const filePath = FILES[key];
  if (!fs.existsSync(filePath)) {
    cache[key] = fallback;
    return cache[key];
  }
  const raw = fs.readFileSync(filePath, 'utf8');
  cache[key] = JSON.parse(raw);
  return cache[key];
}

function backupFile(key) {
  const filePath = FILES[key];
  if (!fs.existsSync(filePath)) return;
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const dest = path.join(BACKUP_DIR, `${key}-${stamp}.json`);
  fs.copyFileSync(filePath, dest);
}

function writeJson(key, data, { createBackup = true } = {}) {
  const filePath = FILES[key];
  if (createBackup) backupFile(key);
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
  cache[key] = data;
  return data;
}

function invalidateCache(key) {
  if (key) cache[key] = null;
  else cache = { cities: null, places: null, events: null, users: null };
}

// Koordinatlardan güvenli Google Maps URL'i üretir (uydurma veri eklemez)
function buildGoogleMapsPlaceUrl(lat, lng, name) {
  if (typeof lat !== 'number' || typeof lng !== 'number' || Number.isNaN(lat) || Number.isNaN(lng)) {
    return null;
  }
  const q = name ? `${lat},${lng}` : `${lat},${lng}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

// Adres dizesinden yalnızca güvenilir biçimde ilçe çıkarımı dener (örn. "Sultanahmet, Fatih/İstanbul" veya "Fatih, İstanbul")
function inferDistrictFromAddress(address, cityName) {
  if (!address || typeof address !== 'string') return null;
  const slashMatch = address.match(/([A-Za-zÇĞİÖŞÜçğıöşü\s-]+)\s*\/\s*([A-Za-zÇĞİÖŞÜçğıöşü\s-]+)$/);
  if (slashMatch) {
    const candidate = slashMatch[1].split(',').pop().trim();
    if (candidate && candidate.length >= 2 && candidate.length <= 30) return candidate;
  }
  const parts = address.split(',').map(s => s.trim()).filter(Boolean);
  if (parts.length >= 2) {
    const last = parts[parts.length - 1].toLocaleLowerCase('tr');
    const prev = parts[parts.length - 2];
    if (cityName && last.includes(cityName.toLocaleLowerCase('tr')) && prev && prev.length <= 28) {
      return prev;
    }
  }
  return null;
}

function normalizeCity(c, placeCounts = {}, activeEventCounts = {}, totalEventCounts = {}) {
  const meta = PROVINCE_META[c.id] || {};
  let placeCount = placeCounts[c.id] || 0;
  let activeEventCount = activeEventCounts[c.id] || 0;
  let totalEventCount = totalEventCounts[c.id] || 0;

  if (c.isTour && Array.isArray(c.cityIds)) {
    placeCount = c.cityIds.reduce((s, id) => s + (placeCounts[id] || 0), 0);
    activeEventCount = c.cityIds.reduce((s, id) => s + (activeEventCounts[id] || 0), 0);
    totalEventCount = c.cityIds.reduce((s, id) => s + (totalEventCounts[id] || 0), 0);
  }

  return {
    ...c,
    plateCode: c.plateCode || meta.plate || null,
    region: c.region || meta.region || (c.isTour ? 'Bölge Turu' : 'Türkiye'),
    lat: typeof c.lat === 'number' ? c.lat : (meta.lat ?? null),
    lng: typeof c.lng === 'number' ? c.lng : (meta.lng ?? null),
    isProvince: Boolean(meta.plate && !c.isTour),
    placeCount,
    activeEventCount,
    totalEventCount,
    hasData: placeCount > 0 || activeEventCount > 0,
  };
}

function normalizePlace(p, cityMap = null) {
  const city = cityMap ? cityMap.get(p.cityId) : null;
  const district = p.district || inferDistrictFromAddress(p.address, city?.name) || null;
  const googleMapsUrl = p.googleMapsUrl || buildGoogleMapsPlaceUrl(p.lat, p.lng, p.name);
  const photos = Array.isArray(p.photos) && p.photos.length > 0
    ? p.photos
    : [p.image, p.secondaryImage, p.atmosphereImage].filter(Boolean);

  const missingFields = [];
  if (!p.image) missingFields.push('image');
  if (!district) missingFields.push('district');
  if (!p.address) missingFields.push('address');
  if (typeof p.lat !== 'number' || typeof p.lng !== 'number') missingFields.push('coordinates');
  if (!p.openTime || !p.closeTime) missingFields.push('openHours');
  if (!p.ticketInfo && !p.reservationUrl) missingFields.push('ticketInfo');
  if (!p.lastVerifiedAt) missingFields.push('lastVerifiedAt');

  return {
    ...p,
    cityName: city?.name || p.cityId,
    district,
    photos,
    googleMapsUrl,
    ticketInfo: p.ticketInfo || (p.museumCardValid ? 'Müzekart geçerlidir' : null),
    reservationUrl: p.reservationUrl || null,
    source: p.source || 'mevcut_veri_seti',
    lastVerifiedAt: p.lastVerifiedAt || null,
    verificationStatus: p.verificationStatus || (p.lastVerifiedAt ? 'verified' : 'needs_verification'),
    missingFields,
  };
}

function normalizeEvent(e, cityMap = null) {
  const city = cityMap ? cityMap.get(e.cityId) : null;
  const now = new Date();
  const endsAtDate = e.endsAt ? new Date(e.endsAt) : null;
  const isExpired = !endsAtDate || Number.isNaN(endsAtDate.getTime()) || endsAtDate < now;
  const isPublished = e.status !== 'unpublished';
  const district = e.district || inferDistrictFromAddress(e.venueAddress, city?.name) || null;
  const googleMapsUrl = e.googleMapsUrl || buildGoogleMapsPlaceUrl(e.lat, e.lng, e.venueName || e.name);

  return {
    ...e,
    type: 'event',
    cityName: city?.name || e.cityId,
    district,
    googleMapsUrl,
    ticketUrl: e.ticketUrl || e.reservationUrl || null,
    source: e.source || 'mevcut_veri_seti',
    lastUpdatedAt: e.lastUpdatedAt || e.lastVerifiedAt || null,
    verificationStatus: e.verificationStatus || (e.lastVerifiedAt ? 'verified' : 'unverified_archive'),
    status: !isPublished ? 'unpublished' : (isExpired ? 'expired' : 'active'),
    isExpired,
  };
}

function getRawCities() { return readJson('cities', []); }
function getRawPlaces() { return readJson('places', []); }
function getRawEvents() { return readJson('events', []); }
function getRawUsers()  { return readJson('users', []); }

function getCityMap() {
  const map = new Map();
  for (const c of getRawCities()) map.set(c.id, c);
  return map;
}

function getEnrichedCities() {
  const rawCities = getRawCities();
  const rawPlaces = getRawPlaces();
  const rawEvents = getRawEvents();
  const now = new Date();

  const placeCounts = {};
  for (const p of rawPlaces) {
    placeCounts[p.cityId] = (placeCounts[p.cityId] || 0) + 1;
  }

  const activeEventCounts = {};
  const totalEventCounts = {};
  for (const e of rawEvents) {
    if (e.status === 'unpublished') continue;
    totalEventCounts[e.cityId] = (totalEventCounts[e.cityId] || 0) + 1;
    if (e.endsAt && new Date(e.endsAt) >= now) {
      activeEventCounts[e.cityId] = (activeEventCounts[e.cityId] || 0) + 1;
    }
  }

  return rawCities.map(c => normalizeCity(c, placeCounts, activeEventCounts, totalEventCounts));
}

function getNormalizedPlaces() {
  const cityMap = getCityMap();
  return getRawPlaces().map(p => normalizePlace(p, cityMap));
}

function getNormalizedEvents() {
  const cityMap = getCityMap();
  return getRawEvents().map(e => normalizeEvent(e, cityMap));
}

// 81 İl Veri Kapsama ve Kalite Raporu
function getCoverageReport() {
  const cities = getEnrichedCities();
  const places = getNormalizedPlaces();
  const events = getNormalizedEvents();

  const placesByCity = {};
  const catsByCity = {};
  const duplicateNames = [];
  const seenKeys = new Map();

  for (const p of places) {
    if (!placesByCity[p.cityId]) placesByCity[p.cityId] = [];
    placesByCity[p.cityId].push(p);
    if (!catsByCity[p.cityId]) catsByCity[p.cityId] = new Set();
    catsByCity[p.cityId].add(p.category);

    const dupKey = `${p.cityId}::${String(p.name || '').toLocaleLowerCase('tr').trim()}`;
    if (seenKeys.has(dupKey)) {
      duplicateNames.push({
        cityId: p.cityId,
        name: p.name,
        ids: [seenKeys.get(dupKey), p.id],
      });
    } else {
      seenKeys.set(dupKey, p.id);
    }
  }

  const provinces = cities
    .filter(c => c.isProvince)
    .sort((a, b) => Number(a.plateCode) - Number(b.plateCode));

  const targetCatIds = TARGET_PLACE_CATEGORIES.map(c => c.id);

  const provinceRows = provinces.map(c => {
    const cityPlaces = placesByCity[c.id] || [];
    const presentCats = [...(catsByCity[c.id] || [])];
    const missingImages = cityPlaces.filter(p => !p.image).length;
    const unverifiedPlaces = cityPlaces.filter(p => p.verificationStatus !== 'verified').length;
    const status =
      cityPlaces.length >= 10 ? 'strong' :
      cityPlaces.length > 0   ? 'partial' :
                                'missing';

    return {
      id: c.id,
      plateCode: c.plateCode,
      name: c.name,
      region: c.region,
      placeCount: cityPlaces.length,
      activeEventCount: c.activeEventCount,
      totalEventCount: c.totalEventCount,
      categories: presentCats,
      missingCategoryCount: Math.max(0, targetCatIds.length - presentCats.length),
      missingImages,
      unverifiedPlaces,
      status,
    };
  });

  const activeEvents = events.filter(e => e.status === 'active');
  const expiredEvents = events.filter(e => e.status === 'expired');

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      totalProvinces: provinces.length,
      provincesWithPlaces: provinceRows.filter(r => r.placeCount > 0).length,
      provincesMissingPlaces: provinceRows.filter(r => r.placeCount === 0).length,
      provincesWithActiveEvents: provinceRows.filter(r => r.activeEventCount > 0).length,
      totalPlaces: places.length,
      verifiedPlaces: places.filter(p => p.verificationStatus === 'verified').length,
      placesMissingImage: places.filter(p => !p.image).length,
      placesMissingDistrict: places.filter(p => !p.district).length,
      duplicatePlaceCandidates: duplicateNames.length,
      totalEvents: events.length,
      activeEvents: activeEvents.length,
      expiredEvents: expiredEvents.length,
    },
    regions: REGIONS,
    targetPlaceCategories: TARGET_PLACE_CATEGORIES,
    targetEventCategories: TARGET_EVENT_CATEGORIES,
    duplicates: duplicateNames,
    provinces: provinceRows,
  };
}

module.exports = {
  FILES,
  getRawCities,
  getRawPlaces,
  getRawEvents,
  getRawUsers,
  writeJson,
  invalidateCache,
  getCityMap,
  getEnrichedCities,
  getNormalizedPlaces,
  getNormalizedEvents,
  normalizeCity,
  normalizePlace,
  normalizeEvent,
  buildGoogleMapsPlaceUrl,
  getCoverageReport,
};
