const express = require('express');
const router = express.Router();
const {
  getPlacesRaw,
  getEventsRaw,
  normalizePlace,
  normalizeEvent,
} = require('../lib/dataStore');

// Resmi Google Maps Directions URL üreticisi (mobil uygulama + web uyumlu)
// https://developers.google.com/maps/documentation/urls/get-started#directions-action
function buildGoogleMapsDirectionsUrl(stops, mode = 'walking', startLocation = null) {
  const validStops = (stops || []).filter(
    (s) => typeof s.lat === 'number' && typeof s.lng === 'number'
  );
  if (validStops.length === 0) return null;

  const travelmode = mode === 'driving' ? 'driving' : 'walking';
  const points = [];
  if (
    startLocation &&
    typeof startLocation.lat === 'number' &&
    typeof startLocation.lng === 'number'
  ) {
    points.push(`${startLocation.lat},${startLocation.lng}`);
  }
  for (const s of validStops) {
    points.push(`${s.lat},${s.lng}`);
  }

  if (points.length === 1) {
    return `https://www.google.com/maps/dir/?api=1&destination=${points[0]}&travelmode=${travelmode}`;
  }

  const origin = points[0];
  const destination = points[points.length - 1];
  // Google Maps URL en fazla 9 ara durak (waypoints) destekler
  const waypoints = points.slice(1, -1).slice(0, 9);

  const params = new URLSearchParams({
    api: '1',
    origin,
    destination,
    travelmode,
  });
  if (waypoints.length > 0) {
    params.set('waypoints', waypoints.join('|'));
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

function getTimeSlot(minutes) {
  if (minutes < 12 * 60) return 'morning';
  if (minutes < 17 * 60 + 30) return 'afternoon';
  return 'evening';
}

// POST /api/route/generate - Akıllı rota oluşturma (yer + etkinlik hibrit, başlangıç noktası, bütçe, çok gün)
router.post('/generate', async (req, res) => {
  const {
    likedPlaceIds,
    startTime = '09:00',
    maxHours = 8,
    mode = 'walking', // 'walking' | 'driving'
    maxDays = 3,
    startLocation = null, // { lat, lng, name }
    maxBudget = null, // TL (opsiyonel toplam yetişkin bütçesi)
    interests = [],
  } = req.body || {};

  if (!Array.isArray(likedPlaceIds) || likedPlaceIds.length === 0) {
    return res.status(400).json({ error: 'No liked places provided' });
  }

  if (typeof startTime !== 'string' || !/^\d{2}:\d{2}$/.test(startTime)) {
    return res.status(400).json({ error: 'Invalid startTime format. Use HH:MM' });
  }

  const safeMaxHours = Number(maxHours);
  if (!Number.isFinite(safeMaxHours) || safeMaxHours <= 0 || safeMaxHours > 24) {
    return res.status(400).json({ error: 'maxHours must be between 1 and 24' });
  }

  if (!['walking', 'driving'].includes(mode)) {
    return res.status(400).json({ error: 'mode must be walking or driving' });
  }

  const safeMaxDays = Math.min(Math.max(Number(maxDays) || 1, 1), 14);

  const allPlaces = getPlacesRaw();
  const allEvents = getEventsRaw();

  // Hem mekanları hem etkinlikleri çözümle (duplicate ID'leri tekilleştir)
  const seen = new Set();
  const resolvedItems = [];
  for (const id of likedPlaceIds) {
    const key = String(id);
    if (seen.has(key)) continue;
    seen.add(key);

    const placeMatch = allPlaces.find((p) => String(p.id) === key);
    if (placeMatch) {
      resolvedItems.push(normalizePlace(placeMatch));
      continue;
    }
    const eventMatch = allEvents.find((e) => String(e.id) === key);
    if (eventMatch) {
      const ev = normalizeEvent(eventMatch);
      const st = ev.startsAt ? new Date(ev.startsAt) : null;
      const en = ev.endsAt ? new Date(ev.endsAt) : null;
      const openTime = st && !Number.isNaN(st.getTime())
        ? `${String(st.getHours()).padStart(2, '0')}:${String(st.getMinutes()).padStart(2, '0')}`
        : '10:00';
      const closeTime = en && !Number.isNaN(en.getTime())
        ? `${String(en.getHours()).padStart(2, '0')}:${String(en.getMinutes()).padStart(2, '0')}`
        : '23:00';
      resolvedItems.push({
        ...ev,
        isEvent: true,
        openTime,
        closeTime,
        duration: ev.duration || 120,
        price: {
          student: ev.price?.isFree ? 'Ücretsiz' : `${ev.price?.from || 0} TL`,
          adult: ev.price?.isFree ? 'Ücretsiz' : `${ev.price?.from || 0} TL`,
          tourist: ev.price?.isFree ? 'Ücretsiz' : `${ev.price?.from || 0} TL`,
        },
      });
    }
  }

  if (resolvedItems.length === 0) {
    return res.status(400).json({ error: 'No valid places found for given IDs' });
  }

  // Bütçe filtresi: maxBudget verildiyse ücretsizler + bütçe içine sığan en yüksek puanlılar
  let candidateItems = resolvedItems;
  let budgetFilteredOut = 0;
  const numericBudget = maxBudget != null && maxBudget !== '' ? Number(maxBudget) : null;
  if (Number.isFinite(numericBudget) && numericBudget >= 0) {
    const sortedForBudget = [...resolvedItems].sort((a, b) => {
      const pa = parsePrice(a.price?.adult);
      const pb = parsePrice(b.price?.adult);
      if (pa === 0 && pb > 0) return -1;
      if (pb === 0 && pa > 0) return 1;
      return (b.rating || 0) - (a.rating || 0);
    });
    const picked = [];
    let runningCost = 0;
    for (const item of sortedForBudget) {
      const cost = parsePrice(item.price?.adult);
      if (runningCost + cost <= numericBudget) {
        picked.push(item);
        runningCost += cost;
      } else {
        budgetFilteredOut++;
      }
    }
    if (picked.length > 0) {
      candidateItems = picked;
    }
  }

  // Akıllı rota optimizasyonu: başlangıç noktası + kapanış saati + ilgi alanı + 2-opt
  let optimizedRoute = optimizeRoute(candidateItems, startTime, startLocation, interests);
  optimizedRoute = twoOptImprove(optimizedRoute);

  // OSRM gerçek yol süresi + geometri (hata durumunda Haversine fallback)
  const fullOsrmData = await fetchOsrmRoute(optimizedRoute, mode);

  // Çok günlük program oluşturma
  const schedule = buildSchedule(
    optimizedRoute,
    startTime,
    safeMaxHours,
    fullOsrmData,
    mode,
    safeMaxDays,
    startLocation
  );

  // Günlere ayır, her gün için geometri + Google Maps URL + sabah/öğle/akşam dilimi hesapla
  const days = await buildDays(schedule, mode, fullOsrmData, startLocation);

  const totalTravelTime = schedule.reduce((sum, s) => sum + (s.travelTimeFromPrev || 0), 0);
  const totalVisitDuration = schedule.reduce((sum, s) => sum + s.duration, 0);
  const totalBudget = days.reduce(
    (acc, d) => ({
      student: acc.student + d.budget.student,
      adult: acc.adult + d.budget.adult,
      tourist: acc.tourist + d.budget.tourist,
    }),
    { student: 0, adult: 0, tourist: 0 }
  );

  res.json({
    route: schedule,
    days,
    totalDays: days.length,
    totalPlaces: schedule.length,
    totalDuration: totalVisitDuration,
    totalTravelTime,
    totalDistance: calculateTotalDistance(schedule),
    totalBudget,
    budgetLimit: numericBudget,
    budgetFilteredOut,
    startLocation: startLocation || null,
    geometry: fullOsrmData?.geometry || null,
    googleMapsUrl: buildGoogleMapsDirectionsUrl(schedule, mode, startLocation),
    mode,
    osrmUsed: !!fullOsrmData,
    droppedCount: resolvedItems.length - schedule.length,
  });
});

function parsePrice(p) {
  if (!p) return 0;
  const str = String(p).toLowerCase();
  if (str.includes('ücretsiz') || str.includes('free')) return 0;
  const m = str.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
}

async function buildDays(schedule, mode, fullOsrmData, startLocation) {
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

    const slots = {
      morning: stops.filter((s) => s.timeSlot === 'morning'),
      afternoon: stops.filter((s) => s.timeSlot === 'afternoon'),
      evening: stops.filter((s) => s.timeSlot === 'evening'),
    };

    days.push({
      dayNumber: dayNum,
      stops,
      slots,
      geometry,
      googleMapsUrl: buildGoogleMapsDirectionsUrl(
        stops,
        mode,
        dayNum === 1 ? startLocation : null
      ),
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
  if (!timeStr || !String(timeStr).includes(':')) return 9 * 60;
  const [h, m] = String(timeStr).split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function optimizeRoute(places, startTime, startLocation = null, interests = []) {
  if (places.length <= 1) return places;

  const [startH, startM] = startTime.split(':').map(Number);
  let currentMinutes = startH * 60 + startM;

  const interestSet = new Set((interests || []).map((i) => String(i).toLowerCase()));
  const remaining = [...places];
  const route = [];

  // İlk durak seçimi: başlangıç noktası varsa yakınlık + erken kapanma ağırlıklı
  remaining.sort((a, b) => {
    const aClose = parseTime(a.closeTime || '23:59');
    const bClose = parseTime(b.closeTime || '23:59');
    const aAlwaysOpen = a.openTime === '00:00' && a.closeTime === '23:59';
    const bAlwaysOpen = b.openTime === '00:00' && b.closeTime === '23:59';
    if (aAlwaysOpen && !bAlwaysOpen) return 1;
    if (!aAlwaysOpen && bAlwaysOpen) return -1;

    let aScore = aClose / 60;
    let bScore = bClose / 60;
    if (startLocation?.lat != null && startLocation?.lng != null) {
      const da = haversineDistance(startLocation.lat, startLocation.lng, a.lat, a.lng);
      const db = haversineDistance(startLocation.lat, startLocation.lng, b.lat, b.lng);
      aScore = aScore * 0.55 + da * 0.45;
      bScore = bScore * 0.55 + db * 0.45;
    }
    return aScore - bScore;
  });

  route.push(remaining.shift());
  currentMinutes += (route[0].duration || 60) + 15;

  while (remaining.length > 0) {
    const current = route[route.length - 1];
    let bestIdx = 0;
    let bestScore = Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];
      const closeMinutes = parseTime(candidate.closeTime || '23:59');
      const isAlwaysOpen = candidate.openTime === '00:00' && candidate.closeTime === '23:59';

      const dist = haversineDistance(current.lat, current.lng, candidate.lat, candidate.lng);
      const distScore = dist / 10;

      const arrivalTime = currentMinutes + 15;
      const timeUntilClose = closeMinutes - arrivalTime;

      let urgencyScore;
      if (isAlwaysOpen) {
        urgencyScore = 10;
      } else if (timeUntilClose < (candidate.duration || 60)) {
        urgencyScore = -1;
      } else {
        urgencyScore = timeUntilClose / 60;
      }

      const interestBonus = (candidate.tags || []).some((t) =>
        interestSet.has(String(t).toLowerCase())
      )
        ? -0.25
        : 0;

      const score = urgencyScore * 0.65 + distScore * 0.35 + interestBonus;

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
          const aClose = parseTime(candidate[k - 1].closeTime || '23:59');
          const bClose = parseTime(candidate[k].closeTime || '23:59');
          const aAlwaysOpen =
            candidate[k - 1].openTime === '00:00' && candidate[k - 1].closeTime === '23:59';
          const bAlwaysOpen =
            candidate[k].openTime === '00:00' && candidate[k].closeTime === '23:59';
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
  const valid = (stops || []).filter(
    (s) => typeof s.lat === 'number' && typeof s.lng === 'number'
  );
  if (valid.length < 2) {
    return valid.length === 1 ? { legs: [], geometry: null } : null;
  }
  const coords = valid.map((s) => `${s.lng},${s.lat}`).join(';');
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
      legs: r.legs.map((l) => ({ distance: l.distance, duration: l.duration })),
    };
  } catch (e) {
    console.warn('[OSRM] Failed, falling back to haversine:', e.message);
    return null;
  }
}

function buildSchedule(
  places,
  startTime,
  maxHours,
  osrmData,
  mode,
  maxDays = 3,
  startLocation = null
) {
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
    const duration = place.duration || 60;

    let travelMin = 0;
    let distFromPrev = 0;
    if (schedule.length === 0 && startLocation?.lat != null && startLocation?.lng != null) {
      const km = haversineDistance(startLocation.lat, startLocation.lng, place.lat, place.lng) * 1.3;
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
      const end = arrival + duration;
      return {
        arrival,
        end,
        fits: end <= dayEndMinutes,
        isClosedOnArrival: !isAlwaysOpen && (arrival < placeOpen || arrival >= placeClose),
        wouldMissClose: !isAlwaysOpen && end > placeClose,
      };
    };

    if (!isAlwaysOpen && !place.isEvent && (placeClose <= dayStartMinutes || placeOpen >= dayEndMinutes)) {
      continue;
    }

    let attempt = tryFit(currentMinutes + travelMin);
    let usedTravelMin = travelMin;
    let usedDistFromPrev = distFromPrev;

    if (!place.isEvent && attempt.isClosedOnArrival && attempt.wouldMissClose) {
      const fresh = tryFit(dayStartMinutes);
      if (fresh.isClosedOnArrival && fresh.wouldMissClose) continue;
    }

    if (!attempt.fits && !place.isEvent) {
      if (dayNumber >= maxDays) break;
      dayNumber++;
      currentMinutes = dayStartMinutes;
      usedTravelMin = 0;
      usedDistFromPrev = 0;
      attempt = tryFit(dayStartMinutes);
      if (!attempt.fits) break;
    }

    const { arrival, end, isClosedOnArrival, wouldMissClose } = attempt;
    const startHour = Math.floor(arrival / 60) % 24;
    const startMin = arrival % 60;
    const endHour = Math.floor(end / 60) % 24;
    const endMin = end % 60;

    schedule.push({
      ...place,
      duration,
      scheduledStart: `${String(startHour).padStart(2, '0')}:${String(startMin).padStart(2, '0')}`,
      scheduledEnd: `${String(endHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')}`,
      timeSlot: getTimeSlot(arrival),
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
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return 0;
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
