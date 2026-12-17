// Backend routes for place image resolution, controlled Gemini image generation,
// and persistent usage/cost reporting.
//
// Security rules:
// - POST /api/images/generate/:placeId is strictly admin-protected (requireAdmin)
//   AND restricted to local development environment (localhost + non-production).
// - GET /api/images/stats is admin-protected.
// - GET /api/images/place/:placeId is read-only and never triggers Gemini API calls.

const express = require('express');
const router = express.Router();

const { requireAdmin } = require('../lib/auth');
const { getPlacesRaw, getCitiesRaw, normalizePlace } = require('../lib/dataStore');
const { getCachedPlaceImage, getUsageStats } = require('../lib/imageCache');
const { generateImageForPlace, isRealPlacePhoto } = require('../ai/imageGenerator');

const LOOPBACK_IPS = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function isLocalhostRequest(req) {
  const remoteAddr = req.socket?.remoteAddress || req.connection?.remoteAddress || '';
  const reqIp = req.ip || '';
  const forwardedFor = req.headers['x-forwarded-for'];

  // Reject if request came through a remote proxy
  if (forwardedFor) {
    const firstIp = String(forwardedFor).split(',')[0].trim();
    if (!LOOPBACK_IPS.has(firstIp)) return false;
  }

  return LOOPBACK_IPS.has(remoteAddr) || LOOPBACK_IPS.has(reqIp);
}

function requireLocalDev(req, res, next) {
  if (process.env.NODE_ENV === 'production') {
    return res.status(403).json({
      error: 'LOCAL_DEV_ONLY',
      message: 'Görsel üretim endpointi ilk aşamada yalnızca yerel geliştirme ortamında aktiftir.',
    });
  }

  if (!isLocalhostRequest(req)) {
    return res.status(403).json({
      error: 'LOCALHOST_ONLY',
      message: 'Görsel üretim endpointine yalnızca localhost üzerinden erişilebilir.',
    });
  }

  next();
}

/**
 * GET /api/images/place/:placeId
 * Read-only image resolution following strict priority:
 *   1. Real place photo
 *   2. Cached Gemini generated image
 *   3. Fallback indicator (does NOT trigger generation)
 */
router.get('/place/:placeId', (req, res) => {
  const placeId = req.params.placeId;
  const raw = getPlacesRaw().find((p) => String(p.id) === String(placeId));
  if (!raw) {
    return res.status(404).json({ error: 'PLACE_NOT_FOUND', message: 'Mekân bulunamadı.' });
  }

  const place = normalizePlace(raw);
  res.json({
    placeId: place.id,
    name: place.name,
    image: place.image || null,
    imageSource: place.imageSource,
    isAiGenerated: place.isAiGenerated,
    hasRealPhoto: place.hasRealPhoto,
    imageMeta: place.imageMeta || null,
  });
});

/**
 * GET /api/images/stats
 * Admin-only persistent daily quota, cache count, and real API cost statistics.
 */
router.get('/stats', requireLocalDev, requireAdmin, (req, res) => {
  const allPlaces = getPlacesRaw();
  let realPhotoCount = 0;
  let missingRealPhotoCount = 0;

  for (const p of allPlaces) {
    if (isRealPlacePhoto(p.image)) realPhotoCount++;
    else missingRealPhotoCount++;
  }

  const usage = getUsageStats();

  res.json({
    catalog: {
      totalPlaces: allPlaces.length,
      realPhotoCount,
      missingRealPhotoCount,
      aiCoveredMissingCount: usage.cachedPlaceCount,
      remainingMissingCount: Math.max(0, missingRealPhotoCount - usage.cachedPlaceCount),
    },
    usage,
  });
});

/**
 * POST /api/images/generate/:placeId
 * Admin-protected + local-dev-only single-place image generation endpoint.
 * Never overwrites real photos; returns cached AI image if already generated unless force=true.
 */
router.post('/generate/:placeId', requireLocalDev, requireAdmin, async (req, res) => {
  const placeId = req.params.placeId;
  const force = Boolean(req.body?.force === true);

  const raw = getPlacesRaw().find((p) => String(p.id) === String(placeId));
  if (!raw) {
    return res.status(404).json({ error: 'PLACE_NOT_FOUND', message: 'Mekân bulunamadı.' });
  }

  const city = getCitiesRaw().find((c) => c.id === raw.cityId);

  try {
    const result = await generateImageForPlace(raw, {
      cityName: city?.name || raw.cityId,
      force,
      requestedBy: 'admin_local',
    });

    const stats = getUsageStats();
    const statusCode = result.generated ? 201 : 200;

    return res.status(statusCode).json({
      ...result,
      quota: {
        dateKey: stats.dateKey,
        todayGenerated: stats.today.generated,
        todayCostUsd: stats.today.costUsd,
        remainingCount: stats.today.remainingCount,
        remainingBudgetUsd: stats.today.remainingBudgetUsd,
      },
    });
  } catch (err) {
    const status = err.status || (err.code === 'AI_NOT_CONFIGURED' ? 503 : 500);
    if (err.retryAfterSec) {
      res.setHeader('Retry-After', String(err.retryAfterSec));
    }

    // Never leak internal credentials or stack traces to client
    console.error(`[Images/generate:${placeId}]`, err.code || status, err.message);

    return res.status(status).json({
      error: err.code || 'IMAGE_GENERATION_FAILED',
      message: err.message || 'Görsel üretimi başarısız oldu.',
      fallbackRecommended: true,
      cached: Boolean(getCachedPlaceImage(raw.id)),
    });
  }
});

module.exports = router;
