const express = require('express');
const router = express.Router();
const { getNormalizedPlaces, getNormalizedEvents } = require('../lib/dataStore');

// Google Maps Directions URL üretici (resmi api=1 formatı — mobil uygulama + web uyumlu)
// Google Maps ücretsiz URL'i tek linkte 1 origin + 1 destination + en fazla 9 waypoint destekler.
function buildGoogleMapsDirectionsUrls(stops, mode = 'walking', startPoint = null) {
  if (!stops || stops.length === 0) return { primaryUrl: null, segments: [] };
  const travelmode = mode === 'driving' ? 'driving' : 'walking';

  const points = [];
  if (startPoint && Number.isFinite(Number(startPoint.lat)) && Number.isFinite(Number(startPoint.lng))) {
    points.push({
      lat: Number(startPoint.lat),
      lng: Number(startPoint.lng),
      label: startPoint.label || 'Başlangıç Noktası',
    });
  }
  for (const s of stops) {
    if (typeof s.lat === 'number' && typeof s.lng === 'number') {
      points.push({ lat: s.lat, lng: s.lng, label: s.name });
    }
  }

  if (points.length === 0) return { primaryUrl: null, segments: [] };
  if (points.length === 1) {
    const p = points[0];
    const single = `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=${travelmode}`;
    return { primaryUrl: single, segments: [{ index: 1, label: p.label, url: single, stopCount: 1 }] };
  }

  // Google Maps 10 noktalı (origin + max 8/9 waypoints + destination) parçalara ayır
  const MAX_POINTS_PER_LINK = 10;
  const segments = [];
  let cursor = 0;
  let segIdx = 1;

  while (cursor < points.length - 1) {
    const slice = points.slice(cursor, cursor + MAX_POINTS_PER_LINK);
    const origin = `${slice[0].lat},${slice[0].lng}`;
    const destination = `${slice[slice.length - 1].lat},${slice[slice.length - 1].lng}`;
    const mid = slice.slice(1, -1).map(p => `${p.lat},${p.lng}`).join('|');

    const params = new URLSearchParams({
      api: '1',
      origin,
      destination,
      travelmode,
    });
    if (mid) params.set('waypoints', mid);

    const url = `https://www.google.com/maps/dir/?${params.toString()}`;
    segments.push({
      index: segIdx++,
      from: slice[0].label,
      to: slice[slice.length - 1].label,
      stopCount: slice.length,
      url,
    });

    if (cursor + MAX_POINTS_PER_LINK >= points.length) break;
    cursor += MAX_POINTS_PER_LINK - 1; // Son durak bir sonraki segmentin başlangıcı olur
  }

  return {
    primaryUrl: segments[0]?.url || null,
    segments,
  };
}

function getPeriodFromMinutes(minutes) {
  if (minutes < 12 * 60) return 'morning';    // Sabah (< 12:00)
  if (minutes < 17 * 60 + 30) return 'afternoon'; // Öğle / Öğleden Sonra (12:00–17:30)
  return 'evening';                           // Akşam (17:30+)
}

// POST /api/route/generate — Akıllı coğrafi kümelemeli, saat & bütçe duyarlı çok günlü rota motoru
router.post('/generate', async (req, res) => {
  const {
    likedPlaceIds,
    startTime = '09:00',
    maxHours = 8,
    mode = 'walking',
    maxDays = 3,
    budgetMax = null,        // Opsiyonel toplam bütçe limiti (TL)
    budgetTier = 'adult',    // 'adult' | 'student' | 'tourist'
    startPoint = null,       // Opsiyonel { lat, lng, label }
    interests = [],          // Opsiyonel ilgi alanı etiketleri
  } = req.body;

  if (!Array.isArray(likedPlaceIds) || likedPlaceIds.length === 0) {
    return res.status(400).json({ error: 'No liked places provided' });
  }

  if (typeof startTime !== 'string' || !/^\d{2}:\d{2}$/.test(startTime)) {
    return res.status(400).json({ error: 'Invalid startTime format. Use HH:MM' });
  }

  if (typeof maxHours !== 'number' || maxHours <= 0 || maxHours > 24) {
    return res.status(400).json({ error: 'maxHours must be between 1 and 24' });
  }

  if (!['walking', 'driving'].includes(mode)) {
    return res.status(400).json({ error: 'mode must be walking or driving' });
  }

  if (typeof maxDays !== 'number' || maxDays < 1 || maxDays > 7) {
    return res.status(400).json({ error: 'maxDays must be between 1 and 7' });
  }

  const allPlaces = getNormalizedPlaces();
  const allEvents = getNormalizedEvents();
  const placeById = new Map(allPlaces.map(p => [String(p.id), p]));
  const eventById = new Map(allEvents.map(e => [String(e.id), e]));

  let likedItems = likedPlaceIds
    .map(id => {
      const key = String(id);
      if (placeById.has(key)) return placeById.get(key);
      if (eventById.has(key)) {
        const ev = eventById.get(key);
        const startD = ev.startsAt ? new Date(ev.startsAt) : null;
        const endD = ev.endsAt ? new Date(ev.endsAt) : null;
        const openTime = startD && !Number.isNaN(startD.getTime())
          ? `${String(startD.getHours()).padStart(2, '0')}:${String(startD.getMinutes()).padStart(2, '0')}`
          : '10:00';
        const closeTime = endD && !Number.isNaN(endD.getTime())
          ? `${String(endD.getHours()).padStart(2, '0')}:${String(endD.getMinutes()).padStart(2, '0')}`
          : '23:00';
        return {
          ...ev,
          duration: ev.duration || 90,
          openTime,
          closeTime,
          price: {
            student: ev.price?.isFree ? 'Ücretsiz' : `${ev.price?.from || 0} TL`,
            adult: ev.price?.isFree ? 'Ücretsiz' : `${ev.price?.from || 0} TL`,
            tourist: ev.price?.isFree ? 'Ücretsiz' : `${ev.price?.from || 0} TL`,
          },
        };
      }
      return null;
    })
    .filter(Boolean);

  if (likedItems.length === 0) {
    return res.status(400).json({ error: 'No valid places found for given IDs' });
  }

  // Bütçe limiti verildiyse önce ilgi alanı / puan önceliğiyle bütçe içi seçimi uygula
  let budgetDroppedCount = 0;
  const parsedBudgetMax = budgetMax !== null && budgetMax !== '' && Number.isFinite(Number(budgetMax))
    ? Number(budgetMax)
    : null;

  if (parsedBudgetMax !== null && parsedBudgetMax >= 0) {
    const tierKey = ['student', 'adult', 'tourist'].includes(budgetTier) ? budgetTier : 'adult';
    const interestSet = new Set((Array.isArray(interests) ? interests : []).map(x => String(x).toLocaleLowerCase('tr')));
    const ranked = [...likedItems].sort((a, b) => {
      const aMatch = (a.tags || []).filter(t => interestSet.has(String(t).toLocaleLowerCase('tr'))).length;
      const bMatch = (b.tags || []).filter(t => interestSet.has(String(t).toLocaleLowerCase('tr'))).length;
      if (bMatch !== aMatch) return bMatch - aMatch;
      const aCost = parsePrice(a.price?.[tierKey]);
      const bCost = parsePrice(b.price?.[tierKey]);
      if ((aCost === 0) !== (bCost === 0)) return aCost === 0 ? -1 : 1;
      return (b.rating || 0) - (a.rating || 0);
    });
    const withinBudget = [];
    let runningCost = 0;
    for (const item of ranked) {
      const cost = parsePrice(item.price?.[tierKey]);
      if (runningCost + cost <= parsedBudgetMax) {
        withinBudget.push(item);
        runningCost += cost;
      } else {
        budgetDroppedCount++;
      }
    }
    if (withinBudget.length > 0) {
      likedItems = withinBudget;
    }
  }

  // Coğrafi yakınlık + kapanış saati ağırlıklı sıralama + 2-opt
  const validStartPoint =
    startPoint && Number.isFinite(Number(startPoint.lat)) && Number.isFinite(Number(startPoint.lng))
      ? { lat: Number(startPoint.lat), lng: Number(startPoint.lng), label: startPoint.label || 'Başlangıç Noktası' }
      : null;

  let optimizedRoute = optimizeRoute(likedItems, startTime, validStartPoint);
  optimizedRoute = twoOptImprove(optimizedRoute);

  // OSRM gerçek sürüş/yürüyüş süresi + yol geometrisi (hata durumunda Haversine fallback)
  const fullOsrmData = await fetchOsrmRoute(optimizedRoute, mode);

  // Çok günlü program oluştur (Sabah / Öğle / Akşam etiketli)
  const schedule = buildSchedule(optimizedRoute, startTime, maxHours, fullOsrmData, mode, maxDays, validStartPoint);

  // Günlere böl, gün bazlı OSRM geometrisi ve Google Maps Directions URL'leri üret
  const days = await buildDays(schedule, mode, fullOsrmData, validStartPoint);

  const totalTravelTime = schedule.reduce((sum, s) => sum + (s.travelTimeFromPrev || 0), 0);
  const totalVisitDuration = schedule.reduce((sum, s) => sum + s.duration, 0);
  const totalBudget = days.reduce((acc, d) => ({
    student: acc.student + d.budget.student,
    adult: acc.adult + d.budget.adult,
    tourist: acc.tourist + d.budget.tourist,
  }), { student: 0, adult: 0, tourist: 0 });

  const fullMaps = buildGoogleMapsDirectionsUrls(schedule, mode, validStartPoint);

  res.json({
    route: schedule,
    days,
    totalDays: days.length,
    totalPlaces: schedule.length,
    totalDuration: totalVisitDuration,
    totalTravelTime,
    totalDistance: calculateTotalDistance(schedule),
    totalBudget,
    geometry: fullOsrmData?.geometry || null,
    mode,
    startPoint: validStartPoint,
    budgetMax: parsedBudgetMax,
    budgetTier,
    budgetDroppedCount,
    googleMapsUrl: fullMaps.primaryUrl,
    googleMapsSegments: fullMaps.segments,
    osrmUsed: !!fullOsrmData,
    droppedCount: likedPlaceIds.length - schedule.length,
  });
});

// Parse price string like "150 TL" or "Ücretsiz" into number
function parsePrice(p) {
  if (!p) return 0;
  const str = String(p).toLowerCase();
  if (str.includes('ücretsiz') || str.includes('free')) return 0;
  const m = str.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

// Group schedule into days, fetch per-day geometry, compute budgets, morning/afternoon/evening & Google Maps URLs
async function buildDays(schedule, mode, fullOsrmData, startPoint) {
  const byDay = {};
  for (const s of schedule) {
    const dn = s.dayNumber || 1;
    if (!byDay[dn]) byDay[dn] = [];
    byDay[dn].push(s);
  }

  const days = [];
  const sortedDayNums = Object.keys(byDay).map(Number).sort((a, b) => a - b);

  for (const dayNum of sortedDayNums) {
    const stops = byDay[dayNum];
    let geometry = null;

    if (sortedDayNums.length === 1) {
      geometry = fullOsrmData?.geometry || null;
    } else if (stops.length >= 2) {
      const dayOsrm = await fetchOsrmRoute(stops, mode);
      geometry = dayOsrm?.geometry || null;
    }

    const budget = { student: 0, adult: 0, tourist: 0 };
    let totalDuration = 0;
    let totalTravelTime = 0;
    let totalDistance = 0;

    for (const s of stops) {
      totalDuration += s.duration;
      totalTravelTime += s.travelTimeFromPrev || 0;
      totalDistance += s.distanceFromPrev || 0;
      if (s.price && typeof s.price === 'object') {
        budget.student += parsePrice(s.price.student);
        budget.adult += parsePrice(s.price.adult);
        budget.tourist += parsePrice(s.price.tourist);
      }
    }

    const dayMaps = buildGoogleMapsDirectionsUrls(stops, mode, dayNum === 1 ? startPoint : null);

    days.push({
      dayNumber: dayNum,
      stops,
      periods: {
        morning: stops.filter(s => s.period === 'morning'),
        afternoon: stops.filter(s => s.period === 'afternoon'),
        evening: stops.filter(s => s.period === 'evening'),
      },
      geometry,
      googleMapsUrl: dayMaps.primaryUrl,
      googleMapsSegments: dayMaps.segments,
      totalDuration,
      totalTravelTime,
      totalDistance: Math.round(totalDistance * 10) / 10,
      budget,
      startTime: stops[0]?.scheduledStart || '',
      endTime: stops[stops.length - 1]?.scheduledEnd || '',
    });
  }

  return days;
}

function parseTime(timeStr) {
  const [h, m] = String(timeStr || '09:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

// Kapanış saati + coğrafi yakınlık ağırlıklı Nearest Neighbor (başlangıç noktası destekli)
function optimizeRoute(places, startTime, startPoint = null) {
  if (places.length <= 1) return places;

  let currentMinutes = parseTime(startTime);
  const remaining = [...places];
  const route = [];

  if (startPoint) {
    // Başlangıç noktasına yakınlık + erken kapanış dengesiyle ilk durağı seç
    remaining.sort((a, b) => {
      const dA = haversineDistance(startPoint.lat, startPoint.lng, a.lat, a.lng);
      const dB = haversineDistance(startPoint.lat, startPoint.lng, b.lat, b.lng);
      const cA = parseTime(a.closeTime || '23:59') / 60;
      const cB = parseTime(b.closeTime || '23:59') / 60;
      return (dA * 0.6 + cA * 0.4) - (dB * 0.6 + cB * 0.4);
    });
  } else {
    remaining.sort((a, b) => {
      const aClose = parseTime(a.closeTime || '23:59');
      const bClose = parseTime(b.closeTime || '23:59');
      const aAlwaysOpen = a.openTime === '00:00' && a.closeTime === '23:59';
      const bAlwaysOpen = b.openTime === '00:00' && b.closeTime === '23:59';
      if (aAlwaysOpen && !bAlwaysOpen) return 1;
      if (!aAlwaysOpen && bAlwaysOpen) return -1;
      return aClose - bClose;
    });
  }

  route.push(remaining.shift());
  currentMinutes += route[0].duration + 15;

  while (remaining.length > 0) {
    const current = route[route.length - 1];
    let bestIdx = 0;
    let bestScore = Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      const closeMinutes = parseTime(candidate.closeTime || '23:59');
      const isAlwaysOpen = candidate.openTime === '00:00' && candidate.closeTime === '23:59';

      const dist = haversineDistance(current.lat, current.lng, candidate.lat, candidate.lng);
      const distScore = dist / 6; // Coğrafi yakınlığa daha güçlü ağırlık

      const arrivalTime = currentMinutes + 15;
      const timeUntilClose = closeMinutes - arrivalTime;

      let urgencyScore;
      if (isAlwaysOpen) {
        urgencyScore = 8;
      } else if (timeUntilClose < candidate.duration) {
        urgencyScore = -1;
      } else {
        urgencyScore = timeUntilClose / 60;
      }

      const score = urgencyScore * 0.55 + distScore * 0.45;
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    const chosen = remaining.splice(bestIdx, 1)[0];
    route.push(chosen);
    currentMinutes += chosen.duration + 15;
  }

  return route;
}

function twoOptImprove(route) {
  if (route.length < 4) return route;

  const totalDist = (r) => {
    let d = 0;
    for (let i = 1; i < r.length; i++) {
      d += haversineDistance(r[i - 1].lat, r[i - 1].lng, r[i].lat, r[i].lng);
    }
    return d;
  };

  let best = [...route];
  let bestDist = totalDist(best);
  let improved = true;
  let iterations = 0;
  const maxIterations = 50;

  while (improved && iterations < maxIterations) {
    improved = false;
    iterations++;
    for (let i = 1; i < best.length - 2; i++) {
      for (let j = i + 1; j < best.length - 1; j++) {
        const candidate = [
          ...best.slice(0, i),
          ...best.slice(i, j + 1).reverse(),
          ...best.slice(j + 1),
        ];

        let orderingOk = true;
        for (let k = 1; k < candidate.length; k++) {
          const aClose = parseTime(candidate[k - 1].closeTime || '23:59');
          const bClose = parseTime(candidate[k].closeTime || '23:59');
          const aAlwaysOpen = candidate[k - 1].openTime === '00:00' && candidate[k - 1].closeTime === '23:59';
          const bAlwaysOpen = candidate[k].openTime === '00:00' && candidate[k].closeTime === '23:59';
          if (!aAlwaysOpen && !bAlwaysOpen && aClose > bClose + 120) {
            orderingOk = false;
            break;
          }
        }
        if (!orderingOk) continue;

        const candDist = totalDist(candidate);
        if (candDist < bestDist - 0.01) {
          best = candidate;
          bestDist = candDist;
          improved = true;
        }
      }
    }
  }

  return best;
}

async function fetchOsrmRoute(stops, mode) {
  if (!stops || stops.length < 2) {
    return stops && stops.length === 1 ? { legs: [], geometry: null } : null;
  }
  const coords = stops.map(s => `${s.lng},${s.lat}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return null;
    const data = await res.json();
    if (data.code !== 'Ok' || !data.routes?.length) return null;
    const r = data.routes[0];
    return {
      distance: r.distance,
      duration: r.duration,
      geometry: r.geometry,
      legs: r.legs.map(l => ({ distance: l.distance, duration: l.duration })),
    };
  } catch (e) {
    console.warn('[OSRM] Failed, falling back to haversine:', e.message);
    return null;
  }
}

function buildSchedule(places, startTime, maxHours, osrmData, mode, maxDays = 3, startPoint = null) {
  const dayStartMinutes = parseTime(startTime);
  const dayEndMinutes = dayStartMinutes + maxHours * 60;
  let currentMinutes = dayStartMinutes;
  let dayNumber = 1;
  const schedule = [];

  for (let i = 0; i < places.length; i++) {
    const place = places[i];
    const placeOpen = parseTime(place.openTime || '00:00');
    const placeClose = parseTime(place.closeTime || '23:59');
    const isAlwaysOpen = place.openTime === '00:00' && place.closeTime === '23:59';

    let travelMin = 0;
    let distFromPrev = 0;

    if (schedule.length === 0 && startPoint) {
      const km = haversineDistance(startPoint.lat, startPoint.lng, place.lat, place.lng) * 1.25;
      distFromPrev = Math.round(km * 10) / 10;
      const speedKmh = mode === 'driving' ? 35 : 4.5;
      travelMin = Math.max(1, Math.round((km / speedKmh) * 60));
    } else if (schedule.length > 0) {
      if (osrmData?.legs?.[i - 1]) {
        const legKm = osrmData.legs[i - 1].distance / 1000;
        distFromPrev = Math.round(legKm * 10) / 10;
        if (mode === 'driving') {
          travelMin = Math.max(1, Math.round(osrmData.legs[i - 1].duration / 60));
        } else {
          travelMin = Math.max(1, Math.round((legKm / 4.5) * 60));
        }
      } else {
        const prev = places[i - 1];
        const km = haversineDistance(prev.lat, prev.lng, place.lat, place.lng) * 1.3;
        distFromPrev = Math.round(km * 10) / 10;
        const speedKmh = mode === 'driving' ? 35 : 4.5;
        travelMin = Math.max(1, Math.round((km / speedKmh) * 60));
      }
    }

    const tryFit = (dayStartArrival) => {
      let arrival = dayStartArrival;
      if (!isAlwaysOpen && arrival < placeOpen) arrival = placeOpen;
      const end = arrival + (place.duration || 60);
      return {
        arrival,
        end,
        fits: end <= dayEndMinutes,
        isClosedOnArrival: !isAlwaysOpen && (arrival < placeOpen || arrival >= placeClose),
        wouldMissClose: !isAlwaysOpen && end > placeClose,
      };
    };

    if (!isAlwaysOpen && (placeClose <= dayStartMinutes || placeOpen >= dayEndMinutes)) {
      continue;
    }

    let attempt = tryFit(currentMinutes + travelMin);
    let usedTravelMin = travelMin;
    let usedDistFromPrev = distFromPrev;

    if (attempt.isClosedOnArrival && attempt.wouldMissClose) {
      const fresh = tryFit(dayStartMinutes);
      if (fresh.isClosedOnArrival && fresh.wouldMissClose) continue;
    }

    if (!attempt.fits) {
      if (dayNumber >= maxDays) break;
      dayNumber++;
      currentMinutes = dayStartMinutes;
      usedTravelMin = 0;
      usedDistFromPrev = 0;
      attempt = tryFit(dayStartMinutes);
      if (!attempt.fits) break;
    }

    const { arrival, end, isClosedOnArrival, wouldMissClose } = attempt;
    const startHour = Math.floor(arrival / 60);
    const startMin = arrival % 60;
    const endHour = Math.floor(end / 60);
    const endMin = end % 60;

    schedule.push({
      ...place,
      scheduledStart: `${String(startHour).padStart(2, '0')}:${String(startMin).padStart(2, '0')}`,
      scheduledEnd: `${String(endHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')}`,
      period: getPeriodFromMinutes(arrival),
      travelTimeFromPrev: usedTravelMin,
      distanceFromPrev: usedDistFromPrev,
      isClosedOnArrival,
      wouldMissClose,
      dayNumber,
    });

    currentMinutes = end;
  }

  return schedule;
}

function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

function calculateTotalDistance(schedule) {
  return Math.round(schedule.reduce((sum, s) => sum + (s.distanceFromPrev || 0), 0) * 10) / 10;
}

module.exports = router;
