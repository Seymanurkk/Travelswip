const express = require('express');
const router = express.Router();
const store = require('../lib/dataStore');

// Helper: parse "HH:MM" -> minutes since midnight
function parseTime(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

// Helper: handle overnight closeTime (e.g., 12:00 - 00:00 or 10:00 - 02:00)
function getEffectiveClose(openStr, closeStr) {
  const open = parseTime(openStr || '00:00');
  let close = parseTime(closeStr || '23:59');
  if (close <= open && !(open === 0 && close === 0)) {
    close += 1440;
  }
  return { open, close };
}

function isAlwaysOpenPlace(p) {
  return (p.openTime === '00:00' && p.closeTime === '23:59') || (!p.openTime && !p.closeTime);
}

// Parse price string like "150 TL" or "Ücretsiz" into number
function parsePrice(p) {
  if (p == null) return 0;
  if (typeof p === 'number') return p;
  const str = String(p).toLowerCase();
  if (str.includes('ücretsiz') || str.includes('free')) return 0;
  const m = str.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

function getAdultCost(item) {
  if (!item?.price) return 0;
  if (typeof item.price === 'object') {
    if (item.price.isFree) return 0;
    if (item.price.from != null) return parsePrice(item.price.from);
    if (item.price.adult != null) return parsePrice(item.price.adult);
  }
  return parsePrice(item.price);
}

function getPeriod(minutes) {
  const m = minutes % 1440;
  if (m < 12 * 60) return 'morning';
  if (m < 17 * 60 + 30) return 'afternoon';
  return 'evening';
}

function formatHHMM(minutes) {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/**
 * Build official cross-platform Google Maps Directions URL.
 * Opens native Google Maps app on mobile, falls back to Google Maps web everywhere else.
 */
function buildGoogleMapsRouteUrl(stops, mode = 'walking', startPoint = null) {
  if (!Array.isArray(stops) || stops.length === 0) return null;
  const travelmode = mode === 'driving' ? 'driving' : 'walking';

  const coords = stops
    .filter(s => typeof s.lat === 'number' && typeof s.lng === 'number')
    .map(s => `${s.lat},${s.lng}`);
  if (coords.length === 0) return null;

  const hasStart = startPoint && typeof startPoint.lat === 'number' && typeof startPoint.lng === 'number';

  if (!hasStart && coords.length === 1) {
    return `https://www.google.com/maps/dir/?api=1&destination=${coords[0]}&travelmode=${travelmode}`;
  }

  const origin = hasStart ? `${startPoint.lat},${startPoint.lng}` : coords[0];
  const destination = coords[coords.length - 1];
  const midPoints = hasStart ? coords.slice(0, -1) : coords.slice(1, -1);

  // Google Maps URL supports up to 9 waypoints cleanly
  const waypoints = midPoints.slice(0, 9).join('|');
  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode,
  });
  if (waypoints) params.set('waypoints', waypoints);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

// POST /api/route/generate — Smart multi-day route optimization (OSRM + 2-opt + Morning/Afternoon/Evening + Google Maps)
router.post('/generate', async (req, res) => {
  const {
    likedPlaceIds = [],
    likedEventIds = [],
    startTime = '09:00',
    maxHours = 8,
    mode = 'walking',
    maxDays = 3,
    maxBudget = null,
    startPoint = null, // optional { lat, lng, label }
    tripStart = null,  // optional "YYYY-MM-DD"
  } = req.body || {};

  if ((!Array.isArray(likedPlaceIds) || likedPlaceIds.length === 0) &&
      (!Array.isArray(likedEventIds) || likedEventIds.length === 0)) {
    return res.status(400).json({ error: 'En az bir mekan veya etkinlik seçmelisin.' });
  }

  if (typeof startTime !== 'string' || !/^\d{2}:\d{2}$/.test(startTime)) {
    return res.status(400).json({ error: 'Geçersiz başlangıç saati formatı (HH:MM olmalı).' });
  }

  const hoursNum = Number(maxHours);
  if (Number.isNaN(hoursNum) || hoursNum < 1 || hoursNum > 24) {
    return res.status(400).json({ error: 'Günlük süre 1 ile 24 saat arasında olmalı.' });
  }

  if (!['walking', 'driving'].includes(mode)) {
    return res.status(400).json({ error: 'Ulaşım modu walking veya driving olmalı.' });
  }

  const daysNum = Math.min(7, Math.max(1, parseInt(maxDays, 10) || 3));

  const allPlaces = store.getPlaces();
  const allEvents = store.getEvents({ includeUnpublished: true });

  // Deduplicate and hydrate places
  const seenPlaceIds = new Set();
  let likedPlaces = [];
  for (const id of likedPlaceIds) {
    if (seenPlaceIds.has(String(id))) continue;
    const found = allPlaces.find(p => p.id === id || String(p.id) === String(id));
    if (found) {
      seenPlaceIds.add(String(id));
      likedPlaces.push(found);
    }
  }

  // Hydrate events
  const seenEventIds = new Set();
  const likedEvents = [];
  for (const id of likedEventIds) {
    if (seenEventIds.has(String(id))) continue;
    const found = allEvents.find(e => String(e.id) === String(id));
    if (found) {
      seenEventIds.add(String(id));
      likedEvents.push(found);
    }
  }

  if (likedPlaces.length === 0 && likedEvents.length === 0) {
    return res.status(400).json({ error: 'Seçilen ID\'ler için geçerli mekan veya etkinlik bulunamadı.' });
  }

  // Apply optional maxBudget filter (prioritize highest-rated affordable places)
  let budgetFilteredCount = 0;
  if (maxBudget !== null && maxBudget !== '' && !Number.isNaN(Number(maxBudget))) {
    const cap = Number(maxBudget);
    const sortedByValue = [...likedPlaces].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    let running = 0;
    const kept = [];
    for (const p of sortedByValue) {
      const cost = getAdultCost(p);
      if (running + cost <= cap) {
        kept.push(p);
        running += cost;
      } else {
        budgetFilteredCount++;
      }
    }
    likedPlaces = kept;
  }

  // Smart optimization: closing-time-weighted nearest neighbor + 2-opt
  let optimizedRoute = optimizeRoute(likedPlaces, startTime, startPoint);
  optimizedRoute = twoOptImprove(optimizedRoute);

  // Fetch real travel times + geometry from OSRM (fallback to Haversine)
  const fullOsrmData = await fetchOsrmRoute(optimizedRoute, mode);

  // Build schedule with real travel times, overnight-hour support, and multi-day splits
  const placeSchedule = buildSchedule(
    optimizedRoute,
    startTime,
    hoursNum,
    fullOsrmData,
    mode,
    daysNum,
    startPoint
  );

  // Merge any liked events into appropriate days
  const mergedSchedule = mergeEventsIntoSchedule(placeSchedule, likedEvents, tripStart, daysNum, mode);

  // Group into days, fetch per-day OSRM geometry, compute budgets & Google Maps URLs
  const days = await buildDays(mergedSchedule, mode, fullOsrmData, startPoint, tripStart, likedEvents.length > 0);

  const flatSchedule = days.flatMap(d => d.stops);
  const totalTravelTime = flatSchedule.reduce((sum, s) => sum + (s.travelTimeFromPrev || 0), 0);
  const totalVisitDuration = flatSchedule.reduce((sum, s) => sum + (s.duration || 0), 0);
  const totalBudget = days.reduce((acc, d) => ({
    student: acc.student + d.budget.student,
    adult: acc.adult + d.budget.adult,
    tourist: acc.tourist + d.budget.tourist,
  }), { student: 0, adult: 0, tourist: 0 });

  res.json({
    route: flatSchedule,
    days,
    totalDays: days.length,
    totalPlaces: flatSchedule.length,
    totalDuration: totalVisitDuration,
    totalTravelTime,
    totalDistance: calculateTotalDistance(flatSchedule),
    totalBudget,
    geometry: days.length === 1 ? (days[0]?.geometry || fullOsrmData?.geometry || null) : (fullOsrmData?.geometry || null),
    googleMapsUrl: days[0]?.googleMapsUrl || buildGoogleMapsRouteUrl(flatSchedule, mode, startPoint),
    mode,
    startPoint: startPoint || null,
    osrmUsed: !!fullOsrmData,
    droppedCount: (likedPlaces.length + likedEvents.length) - flatSchedule.length + budgetFilteredCount,
    budgetFilteredCount,
    isMixedRoute: likedEvents.length > 0 && likedPlaces.length > 0,
    isEventsRoute: likedEvents.length > 0 && likedPlaces.length === 0,
  });
});

function mergeEventsIntoSchedule(placeSchedule, likedEvents, tripStart, maxDays, mode) {
  if (!likedEvents || likedEvents.length === 0) return placeSchedule;

  const baseDate = tripStart ? new Date(`${tripStart}T00:00:00`) : null;
  const eventStops = likedEvents
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt))
    .map(ev => {
      const start = new Date(ev.startsAt);
      const end = new Date(ev.endsAt);
      let dayNumber = 1;
      if (baseDate && !Number.isNaN(baseDate.getTime())) {
        const evDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
        const diff = Math.round((evDay - baseDate) / (1000 * 60 * 60 * 24));
        dayNumber = Math.min(maxDays, Math.max(1, diff + 1));
      }
      const startMin = start.getHours() * 60 + start.getMinutes();
      return {
        ...ev,
        scheduledStart: formatHHMM(startMin),
        scheduledEnd: formatHHMM(end.getHours() * 60 + end.getMinutes()),
        period: getPeriod(startMin),
        travelTimeFromPrev: 0,
        distanceFromPrev: 0,
        isClosedOnArrival: false,
        wouldMissClose: false,
        dayNumber,
      };
    });

  const combined = [...placeSchedule, ...eventStops];
  combined.sort((a, b) => {
    if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
    return parseTime(a.scheduledStart) - parseTime(b.scheduledStart);
  });

  // Recalculate inter-stop travel for mixed days
  const speedKmh = mode === 'driving' ? 35 : 4.5;
  let prev = null;
  return combined.map(stop => {
    if (!prev || prev.dayNumber !== stop.dayNumber) {
      prev = stop;
      return { ...stop, travelTimeFromPrev: stop.travelTimeFromPrev || 0, distanceFromPrev: stop.distanceFromPrev || 0 };
    }
    const km = Math.round(haversineDistance(prev.lat, prev.lng, stop.lat, stop.lng) * 1.3 * 10) / 10;
    const tt = Math.max(1, Math.round((km / speedKmh) * 60));
    prev = stop;
    return { ...stop, travelTimeFromPrev: tt, distanceFromPrev: km };
  });
}

async function buildDays(schedule, mode, fullOsrmData, startPoint, tripStart, hasEvents) {
  const byDay = {};
  for (const s of schedule) {
    const dn = s.dayNumber || 1;
    if (!byDay[dn]) byDay[dn] = [];
    byDay[dn].push(s);
  }

  const days = [];
  const sortedDayNums = Object.keys(byDay).map(Number).sort((a, b) => a - b);
  const baseDate = tripStart ? new Date(`${tripStart}T00:00:00`) : null;

  for (const dayNum of sortedDayNums) {
    const stops = byDay[dayNum];
    let geometry = null;

    if (sortedDayNums.length === 1 && !hasEvents && fullOsrmData?.geometry) {
      geometry = fullOsrmData.geometry;
    } else if (stops.length >= 2) {
      const dayOsrm = await fetchOsrmRoute(stops, mode);
      geometry = dayOsrm?.geometry || null;
    }

    const budget = { student: 0, adult: 0, tourist: 0 };
    let totalDuration = 0;
    let totalTravelTime = 0;
    let totalDistance = 0;

    for (const s of stops) {
      totalDuration += s.duration || 0;
      totalTravelTime += s.travelTimeFromPrev || 0;
      totalDistance += s.distanceFromPrev || 0;
      if (s.price && typeof s.price === 'object') {
        if (s.price.from != null) {
          const v = s.price.isFree ? 0 : parsePrice(s.price.from);
          budget.student += v;
          budget.adult += v;
          budget.tourist += v;
        } else {
          budget.student += parsePrice(s.price.student);
          budget.adult += parsePrice(s.price.adult);
          budget.tourist += parsePrice(s.price.tourist);
        }
      }
    }

    let dayDate = null;
    if (baseDate && !Number.isNaN(baseDate.getTime())) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + (dayNum - 1));
      dayDate = d.toISOString();
    }

    const periods = {
      morning: stops.filter(s => s.period === 'morning'),
      afternoon: stops.filter(s => s.period === 'afternoon'),
      evening: stops.filter(s => s.period === 'evening'),
    };

    days.push({
      dayNumber: dayNum,
      dayDate,
      stops,
      periods,
      geometry,
      googleMapsUrl: buildGoogleMapsRouteUrl(stops, mode, startPoint),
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

// Closing-time-weighted nearest neighbor algorithm (respects optional startPoint)
function optimizeRoute(places, startTime, startPoint = null) {
  if (places.length <= 1) return places;

  let currentMinutes = parseTime(startTime);
  const remaining = [...places];
  const route = [];

  const hasStart = startPoint && typeof startPoint.lat === 'number' && typeof startPoint.lng === 'number';

  remaining.sort((a, b) => {
    const aAlways = isAlwaysOpenPlace(a);
    const bAlways = isAlwaysOpenPlace(b);
    if (aAlways && !bAlways) return 1;
    if (!aAlways && bAlways) return -1;
    if (hasStart) {
      const da = haversineDistance(startPoint.lat, startPoint.lng, a.lat, a.lng);
      const db = haversineDistance(startPoint.lat, startPoint.lng, b.lat, b.lng);
      const aClose = getEffectiveClose(a.openTime, a.closeTime).close;
      const bClose = getEffectiveClose(b.openTime, b.closeTime).close;
      return (aClose / 60 * 0.5 + da * 0.5) - (bClose / 60 * 0.5 + db * 0.5);
    }
    return getEffectiveClose(a.openTime, a.closeTime).close - getEffectiveClose(b.openTime, b.closeTime).close;
  });

  route.push(remaining.shift());
  currentMinutes += (route[0].duration || 60) + 15;

  while (remaining.length > 0) {
    const current = route[route.length - 1];
    let bestIdx = 0;
    let bestScore = Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      const isAlways = isAlwaysOpenPlace(candidate);
      const { close: closeMinutes } = getEffectiveClose(candidate.openTime, candidate.closeTime);

      const dist = haversineDistance(current.lat, current.lng, candidate.lat, candidate.lng);
      const distScore = dist / 8;

      const arrivalTime = currentMinutes + 15;
      const timeUntilClose = closeMinutes - arrivalTime;

      let urgencyScore;
      if (isAlways) {
        urgencyScore = 10;
      } else if (timeUntilClose < (candidate.duration || 60)) {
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
    currentMinutes += (chosen.duration || 60) + 15;
  }

  return route;
}

// 2-opt improvement preserving closing-time ordering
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

  while (improved && iterations < 50) {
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
          const aAlways = isAlwaysOpenPlace(candidate[k - 1]);
          const bAlways = isAlwaysOpenPlace(candidate[k]);
          const aClose = getEffectiveClose(candidate[k - 1].openTime, candidate[k - 1].closeTime).close;
          const bClose = getEffectiveClose(candidate[k].openTime, candidate[k].closeTime).close;
          if (!aAlways && !bAlways && aClose > bClose + 120) {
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

// Call OSRM public API for real travel geometry + times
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

// Build time schedule with real travel times, overnight hours, accurate prev-stop tracking & multi-day splitting
function buildSchedule(places, startTime, maxHours, osrmData, mode, maxDays = 3, startPoint = null) {
  const dayStartMinutes = parseTime(startTime);
  const dayEndMinutes = dayStartMinutes + maxHours * 60;
  let currentMinutes = dayStartMinutes;
  let dayNumber = 1;
  const schedule = [];
  let lastScheduledIdx = -1;

  for (let i = 0; i < places.length; i++) {
    const place = places[i];
    const isAlways = isAlwaysOpenPlace(place);
    const { open: placeOpen, close: placeClose } = getEffectiveClose(place.openTime, place.closeTime);
    const duration = place.duration || 60;

    // Compute travel time from ACTUAL previous scheduled stop (fixing skipped-stop bug!)
    let travelMin = 0;
    let distFromPrev = 0;
    const speedKmh = mode === 'driving' ? 35 : 4.5;

    if (schedule.length > 0) {
      const prevStop = schedule[schedule.length - 1];
      if (lastScheduledIdx === i - 1 && osrmData?.legs?.[i - 1]) {
        const legKm = osrmData.legs[i - 1].distance / 1000;
        distFromPrev = Math.round(legKm * 10) / 10;
        travelMin = mode === 'driving'
          ? Math.max(1, Math.round(osrmData.legs[i - 1].duration / 60))
          : Math.max(1, Math.round((legKm / 4.5) * 60));
      } else {
        const km = haversineDistance(prevStop.lat, prevStop.lng, place.lat, place.lng) * 1.3;
        distFromPrev = Math.round(km * 10) / 10;
        travelMin = Math.max(1, Math.round((km / speedKmh) * 60));
      }
    } else if (startPoint && typeof startPoint.lat === 'number' && typeof startPoint.lng === 'number') {
      const km = haversineDistance(startPoint.lat, startPoint.lng, place.lat, place.lng) * 1.3;
      distFromPrev = Math.round(km * 10) / 10;
      travelMin = Math.max(1, Math.round((km / speedKmh) * 60));
    }

    const tryFit = (arrivalBase) => {
      let arrival = arrivalBase;
      if (!isAlways && arrival < placeOpen) arrival = placeOpen;
      const end = arrival + duration;
      return {
        arrival,
        end,
        fits: end <= dayEndMinutes,
        isClosedOnArrival: !isAlways && (arrival < placeOpen || arrival >= placeClose),
        wouldMissClose: !isAlways && end > placeClose,
      };
    };

    // Drop places completely outside the day window (now handles overnight venues cleanly!)
    if (!isAlways && (placeClose <= dayStartMinutes || placeOpen >= dayEndMinutes)) {
      continue;
    }

    let attempt = tryFit(currentMinutes + travelMin);
    let usedTravelMin = travelMin;
    let usedDistFromPrev = distFromPrev;

    if (attempt.isClosedOnArrival && attempt.wouldMissClose) {
      const fresh = tryFit(dayStartMinutes);
      if (fresh.isClosedOnArrival && fresh.wouldMissClose) continue;
    }

    if (!attempt.fits || attempt.isClosedOnArrival) {
      if (dayNumber >= maxDays) continue;
      dayNumber++;
      currentMinutes = dayStartMinutes;
      usedTravelMin = 0;
      usedDistFromPrev = 0;
      attempt = tryFit(dayStartMinutes);
      if (!attempt.fits) continue;
    }

    const { arrival, end, isClosedOnArrival, wouldMissClose } = attempt;

    schedule.push({
      ...place,
      scheduledStart: formatHHMM(arrival),
      scheduledEnd: formatHHMM(end),
      period: getPeriod(arrival),
      travelTimeFromPrev: usedTravelMin,
      distanceFromPrev: usedDistFromPrev,
      isClosedOnArrival,
      wouldMissClose,
      dayNumber,
    });

    lastScheduledIdx = i;
    currentMinutes = end;
  }

  return schedule;
}

function haversineDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calculateTotalDistance(schedule) {
  return Math.round(schedule.reduce((sum, s) => sum + (s.distanceFromPrev || 0), 0) * 10) / 10;
}

module.exports = router;
