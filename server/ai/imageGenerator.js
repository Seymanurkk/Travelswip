// Google Gemini Image Generation service using the official @google/genai SDK.
// Strictly backend-only: reads GEMINI_API_KEY from process.env and never exposes it.

require('dotenv').config();
const { calculateCostFromUsage } = require('./pricing');
const {
  getCachedPlaceImage,
  saveGeneratedPlaceImage,
  appendGenerationLog,
  checkGenerationAllowance,
} = require('../lib/imageCache');

const DEFAULT_IMAGE_MODEL =
  process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image';
const DEFAULT_ASPECT_RATIO = process.env.GEMINI_IMAGE_ASPECT_RATIO || '3:4';
const DEFAULT_IMAGE_SIZE = process.env.GEMINI_IMAGE_SIZE || '1K';
const REQUEST_TIMEOUT_MS = Math.max(
  10_000,
  parseInt(process.env.GEMINI_IMAGE_TIMEOUT_MS || '45000', 10) || 45_000
);

// Prevent duplicate concurrent API calls for the same placeId
const inFlightRequests = new Map();

// Lazy singleton for @google/genai (works cleanly in CommonJS via require or dynamic import)
let _clientPromise = null;
async function getGenAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error('GEMINI_API_KEY server/.env içinde tanımlı değil.');
    err.code = 'AI_NOT_CONFIGURED';
    err.status = 503;
    throw err;
  }

  if (!_clientPromise) {
    _clientPromise = (async () => {
      let GoogleGenAI;
      try {
        ({ GoogleGenAI } = require('@google/genai'));
      } catch {
        const mod = await import('@google/genai');
        GoogleGenAI = mod.GoogleGenAI;
      }
      if (!GoogleGenAI) {
        const err = new Error('@google/genai SDK yüklenemedi.');
        err.code = 'SDK_LOAD_FAILED';
        err.status = 500;
        throw err;
      }
      return new GoogleGenAI({ apiKey });
    })();
  }

  return _clientPromise;
}

const CATEGORY_VISUAL_HINTS = {
  shopping: 'authentic traditional Turkish bazaar and artisan market street, warm textiles, local crafts, inviting sunlit stalls',
  landmark: 'iconic historic architecture and atmospheric cultural landmark in Turkey, rich stonework and dramatic daylight',
  museum: 'historic Turkish museum architecture and curated cultural heritage interior or courtyard, warm architectural lighting',
  nature: 'breathtaking Turkish natural landscape, crisp natural light, rich atmospheric depth',
  beach: 'crystal clear Mediterranean or Aegean Turkish coastline, sunlit turquoise water and scenic shore',
  viewpoint: 'sweeping panoramic Turkish scenic overlook during golden hour, dramatic horizon',
  park: 'lush tranquil public park and scenic green promenade in Turkey, warm natural daylight',
  experience: 'authentic Turkish cultural travel experience, inviting atmosphere, rich textures and natural light',
  food: 'authentic Turkish culinary setting and traditional local ambiance, warm inviting lighting',
  gallery: 'refined contemporary and cultural art gallery atmosphere, architectural light and space',
  culture: 'traditional Turkish cultural heritage site with authentic regional character',
};

/**
 * Builds a realistic, travel-editorial prompt tailored for vertical TravelSwipe cards (3:4).
 */
function buildPlaceImagePrompt(place, cityName) {
  const locationParts = [place.name, place.district, cityName || place.cityId, 'Turkey']
    .filter(Boolean)
    .join(', ');
  const categoryHint =
    CATEGORY_VISUAL_HINTS[place.category] ||
    'authentic Turkish travel destination, rich regional architecture and atmosphere';
  const tags = Array.isArray(place.tags) && place.tags.length > 0
    ? place.tags.slice(0, 5).join(', ')
    : '';
  const description = (place.description || '').trim();

  return [
    `Editorial travel photography representing ${locationParts}.`,
    description ? `Context: ${description}` : '',
    `Scene style: ${categoryHint}.`,
    tags ? `Atmosphere keywords: ${tags}.` : '',
    'Composition: vertical 3:4 portrait framing suitable for a mobile travel discovery card, with rich visual interest in the upper and center two-thirds and slightly calmer darker tones near the very bottom edge for text legibility.',
    'Lighting & camera: natural late-afternoon golden-hour light, shot on a 35mm full-frame lens, crisp architectural and environmental details, true-to-life colors, realistic depth of field.',
    'Strict constraints: photorealistic travel scene only; NO text, NO typography, NO signs with readable words, NO logos, NO watermarks, NO borders, NO collages, NO split screens, NO distorted faces.',
  ]
    .filter(Boolean)
    .join(' ');
}

function isRealPlacePhoto(imageUrl) {
  if (typeof imageUrl !== 'string') return false;
  const trimmed = imageUrl.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/generated-places/')) return false;
  // Known generic fallback photo
  if (trimmed.includes('photo-1502602898657')) return false;
  return trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/');
}

function withTimeout(promise, ms) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(`Gemini görsel üretimi ${Math.round(ms / 1000)} saniye içinde tamamlanamadı.`);
      err.code = 'GENERATION_TIMEOUT';
      err.status = 504;
      reject(err);
    }, ms);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => clearTimeout(timer));
}

function extractImagePart(response) {
  const candidates = response?.candidates || [];
  for (const candidate of candidates) {
    const parts = candidate?.content?.parts || [];
    for (const part of parts) {
      if (part?.inlineData?.data) {
        const mimeType = part.inlineData.mimeType || 'image/png';
        return {
          base64: part.inlineData.data,
          mimeType,
          finishReason: candidate.finishReason || null,
        };
      }
    }
  }
  return null;
}

function normalizeGeminiError(err) {
  const rawMessage = String(err?.message || 'Gemini görsel üretimi başarısız oldu.');
  let parsed = null;
  try {
    parsed = JSON.parse(rawMessage);
  } catch { /* plain text message */ }

  const apiErr = parsed?.error || null;
  const httpStatus = Number(err?.status || apiErr?.code || 500);
  const apiStatus = apiErr?.status || '';
  const detailText = apiErr?.message || rawMessage;

  if (httpStatus === 429 || apiStatus === 'RESOURCE_EXHAUSTED') {
    const isZeroFreeTier =
      detailText.includes('limit: 0') && /free[_\s-]?tier/i.test(detailText);
    const out = new Error(
      isZeroFreeTier
        ? 'Mevcut GEMINI_API_KEY ücretsiz planda (Free Tier) olduğu için bu görsel üretim modelinin kotası 0 olarak görünüyor. Google AI Studio üzerinden faturalandırma (Paid Tier) etkinleştirilmesi gerekiyor.'
        : 'Gemini API hız/kota sınırı aşıldı. Lütfen daha sonra tekrar deneyin veya plan/kota durumunuzu kontrol edin.'
    );
    out.code = isZeroFreeTier ? 'GEMINI_FREE_TIER_LIMIT_ZERO' : 'GEMINI_QUOTA_EXCEEDED';
    out.status = 429;
    out.providerStatus = apiStatus || 'RESOURCE_EXHAUSTED';
    out.providerMessage = detailText;
    return out;
  }

  if (httpStatus === 404 || apiStatus === 'NOT_FOUND') {
    const out = new Error(
      `Seçili Gemini görsel modeli (${DEFAULT_IMAGE_MODEL}) API tarafından desteklenmiyor veya bulunamadı.`
    );
    out.code = 'GEMINI_MODEL_NOT_FOUND';
    out.status = 404;
    out.providerMessage = detailText;
    return out;
  }

  if (httpStatus === 401 || httpStatus === 403) {
    const out = new Error('GEMINI_API_KEY yetkisiz veya geçersiz.');
    out.code = 'GEMINI_AUTH_ERROR';
    out.status = httpStatus;
    out.providerMessage = detailText;
    return out;
  }

  return err;
}

/**
 * Generates (or returns cached) Gemini image for a single place.
 * Priority rule enforced:
 *   1. If place already has a real photo -> never generates, returns real photo info.
 *   2. If cached Gemini image exists (and !force) -> returns cached image without API call.
 *   3. Otherwise checks persistent rate limits & daily budget, calls Gemini, saves PNG/WebP, logs actual usage & cost.
 */
async function generateImageForPlace(place, { cityName = null, force = false, requestedBy = 'admin' } = {}) {
  if (!place || place.id == null) {
    const err = new Error('Geçersiz mekân verisi.');
    err.code = 'INVALID_PLACE';
    err.status = 400;
    throw err;
  }

  // Priority 1: Preserve existing real place photo unconditionally
  if (isRealPlacePhoto(place.image)) {
    return {
      status: 'skipped_real_photo',
      generated: false,
      cached: false,
      placeId: place.id,
      image: place.image,
      imageSource: 'real',
      isAiGenerated: false,
      message: 'Bu mekânın mevcut gerçek fotoğrafı var; AI görsel üretimi yapılmadı.',
    };
  }

  // Priority 2: Return cached Gemini image by placeId (avoid duplicate API calls)
  if (!force) {
    const cached = getCachedPlaceImage(place.id);
    if (cached) {
      return {
        status: 'cache_hit',
        generated: false,
        cached: true,
        placeId: place.id,
        image: cached.url,
        imageSource: 'gemini',
        isAiGenerated: true,
        entry: cached,
        message: 'Önbellekteki AI görseli döndürüldü (API çağrısı yapılmadı).',
      };
    }
  }

  // Coalesce concurrent requests for the same placeId
  const lockKey = String(place.id);
  if (inFlightRequests.has(lockKey)) {
    return inFlightRequests.get(lockKey);
  }

  const runPromise = (async () => {
    // Check persistent rate limit & daily count/budget before calling Google API
    const allowance = checkGenerationAllowance();
    if (!allowance.allowed) {
      const err = new Error(allowance.message);
      err.code = allowance.code;
      err.status = 429;
      err.retryAfterSec = allowance.retryAfterSec;
      err.stats = allowance.stats;
      throw err;
    }

    const ai = await getGenAIClient();
    const model = DEFAULT_IMAGE_MODEL;
    const aspectRatio = DEFAULT_ASPECT_RATIO;
    const imageSize = DEFAULT_IMAGE_SIZE;
    const prompt = buildPlaceImagePrompt(place, cityName);
    const startedAt = Date.now();

    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseModalities: ['IMAGE'],
            imageConfig: {
              aspectRatio,
              imageSize,
            },
          },
        }),
        REQUEST_TIMEOUT_MS
      );

      const durationMs = Date.now() - startedAt;
      const imagePart = extractImagePart(response);
      const usageMetadata = response?.usageMetadata || null;
      const cost = calculateCostFromUsage(model, usageMetadata);

      if (!imagePart) {
        const finishReason = response?.candidates?.[0]?.finishReason || 'NO_IMAGE_RETURNED';
        appendGenerationLog({
          placeId: place.id,
          placeName: place.name,
          cityId: place.cityId,
          model,
          status: 'error',
          errorCode: 'NO_IMAGE_DATA',
          errorMessage: `Model görsel verisi döndürmedi (${finishReason}).`,
          durationMs,
          requestedBy,
          usageMetadata,
          cost,
        });

        const err = new Error(`Gemini yanıtında görsel verisi bulunamadı (${finishReason}).`);
        err.code = 'NO_IMAGE_DATA';
        err.status = 502;
        throw err;
      }

      const buffer = Buffer.from(imagePart.base64, 'base64');
      const ext = imagePart.mimeType.includes('webp') ? 'webp' : 'png';
      const normalizedMime = ext === 'webp' ? 'image/webp' : 'image/png';

      const savedEntry = saveGeneratedPlaceImage(place.id, {
        buffer,
        ext,
        mimeType: normalizedMime,
        metadata: {
          placeName: place.name,
          cityId: place.cityId,
          model,
          aspectRatio,
          imageSize,
          prompt,
          durationMs,
          usageMetadata,
          cost,
        },
      });

      appendGenerationLog({
        placeId: place.id,
        placeName: place.name,
        cityId: place.cityId,
        model,
        aspectRatio,
        imageSize,
        fileName: savedEntry.fileName,
        mimeType: savedEntry.mimeType,
        sizeBytes: savedEntry.sizeBytes,
        status: 'success',
        durationMs,
        requestedBy,
        usageMetadata,
        cost,
      });

      return {
        status: 'generated',
        generated: true,
        cached: false,
        placeId: place.id,
        image: savedEntry.url,
        imageSource: 'gemini',
        isAiGenerated: true,
        entry: savedEntry,
        durationMs,
        usageMetadata,
        cost,
      };
    } catch (rawErr) {
      const err = normalizeGeminiError(rawErr);
      // Avoid double-logging errors already logged above
      if (err.code !== 'NO_IMAGE_DATA') {
        const durationMs = Date.now() - startedAt;
        appendGenerationLog({
          placeId: place.id,
          placeName: place.name,
          cityId: place.cityId,
          model,
          status: 'error',
          errorCode: err.code || String(err.status || 'GEMINI_ERROR'),
          errorMessage: err.message || 'Bilinmeyen hata',
          durationMs,
          requestedBy,
        });
      }
      throw err;
    }
  })();

  inFlightRequests.set(lockKey, runPromise);
  try {
    return await runPromise;
  } finally {
    inFlightRequests.delete(lockKey);
  }
}

module.exports = {
  DEFAULT_IMAGE_MODEL,
  DEFAULT_ASPECT_RATIO,
  DEFAULT_IMAGE_SIZE,
  isRealPlacePhoto,
  buildPlaceImagePrompt,
  generateImageForPlace,
};
