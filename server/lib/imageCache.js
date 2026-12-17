// Persistent cache, generation log, rate limiting, and daily budget guard
// for Gemini-generated place images.
// All quota & cost state is persisted to disk so server restarts never reset limits.

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STORAGE_DIR = path.join(__dirname, '..', 'storage', 'generated-places');
const CACHE_FILE = path.join(DATA_DIR, 'generated-images.json');
const LOG_FILE = path.join(DATA_DIR, 'image-generation-log.json');
const PUBLIC_URL_PREFIX = '/generated-places';

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR, { recursive: true });
}

function readJsonSafe(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, 'utf8');
    return raw.trim() ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.error(`[imageCache] Failed to read ${filePath}:`, err.message);
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  ensureDirs();
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function getDateKey(date = new Date()) {
  return date.toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

function getLimits() {
  const dailyCountLimit = Math.max(1, parseInt(process.env.GEMINI_IMAGE_DAILY_LIMIT || '10', 10) || 10);
  const dailyUsdLimit = Math.max(0.05, parseFloat(process.env.GEMINI_IMAGE_MAX_DAILY_USD || '1.00') || 1.0);
  const perMinuteLimit = Math.max(1, parseInt(process.env.GEMINI_IMAGE_RATE_PER_MIN || '5', 10) || 5);
  const perHourLimit = Math.max(1, parseInt(process.env.GEMINI_IMAGE_RATE_PER_HOUR || '20', 10) || 20);
  return { dailyCountLimit, dailyUsdLimit, perMinuteLimit, perHourLimit };
}

// Always load latest cache/log from disk so multi-process or restarts stay consistent.
function readCacheMap() {
  const data = readJsonSafe(CACHE_FILE, {});
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

function readGenerationLogs() {
  const data = readJsonSafe(LOG_FILE, []);
  return Array.isArray(data) ? data : [];
}

/**
 * Returns the cached Gemini image entry for a placeId ONLY if its file exists on disk.
 */
function getCachedPlaceImage(placeId) {
  const key = String(placeId);
  const map = readCacheMap();
  const entry = map[key];
  if (!entry || !entry.fileName) return null;

  const absPath = path.join(STORAGE_DIR, entry.fileName);
  if (!fs.existsSync(absPath)) return null;

  return {
    ...entry,
    url: entry.url || `${PUBLIC_URL_PREFIX}/${entry.fileName}`,
  };
}

/**
 * Saves an image buffer to disk and indexes its metadata in generated-images.json.
 */
function saveGeneratedPlaceImage(placeId, { buffer, ext, mimeType, metadata }) {
  ensureDirs();
  const key = String(placeId);
  const safeExt = ext === 'webp' ? 'webp' : 'png';
  const fileName = `place-${key}.${safeExt}`;
  const absPath = path.join(STORAGE_DIR, fileName);

  // Clean up any stale alternative extension file for the same placeId
  const altExt = safeExt === 'webp' ? 'png' : 'webp';
  const altPath = path.join(STORAGE_DIR, `place-${key}.${altExt}`);
  if (fs.existsSync(altPath)) {
    try { fs.unlinkSync(altPath); } catch { /* noop */ }
  }

  // Atomic file write
  const tmpFile = `${absPath}.tmp`;
  fs.writeFileSync(tmpFile, buffer);
  fs.renameSync(tmpFile, absPath);

  const entry = {
    placeId: Number.isFinite(Number(placeId)) ? Number(placeId) : key,
    url: `${PUBLIC_URL_PREFIX}/${fileName}`,
    fileName,
    mimeType,
    sizeBytes: buffer.length,
    isAiGenerated: true,
    imageSource: 'gemini',
    createdAt: new Date().toISOString(),
    ...metadata,
  };

  const map = readCacheMap();
  map[key] = entry;
  writeJsonAtomic(CACHE_FILE, map);

  return entry;
}

/**
 * Appends a generation attempt (success or failure) to image-generation-log.json.
 */
function appendGenerationLog(record) {
  const logs = readGenerationLogs();
  const now = new Date();
  const entry = {
    timestamp: now.toISOString(),
    dateKey: getDateKey(now),
    ...record,
  };
  logs.push(entry);
  writeJsonAtomic(LOG_FILE, logs);
  return entry;
}

/**
 * Computes persistent usage statistics from image-generation-log.json.
 */
function getUsageStats(dateKey = getDateKey()) {
  const logs = readGenerationLogs();
  const cacheMap = readCacheMap();
  const limits = getLimits();
  const nowMs = Date.now();
  const oneMinAgo = nowMs - 60 * 1000;
  const oneHourAgo = nowMs - 60 * 60 * 1000;

  let todayGenerated = 0;
  let todayFailed = 0;
  let todayCostUsd = 0;
  let todayInputTokens = 0;
  let todayOutputTokens = 0;
  let totalGenerated = 0;
  let totalCostUsd = 0;
  let lastMinuteRequests = 0;
  let lastHourRequests = 0;

  for (const log of logs) {
    const ts = Date.parse(log.timestamp);
    const isApiCall = log.status === 'success' || log.status === 'error';
    if (isApiCall && Number.isFinite(ts)) {
      if (ts >= oneMinAgo) lastMinuteRequests++;
      if (ts >= oneHourAgo) lastHourRequests++;
    }

    const cost = Number(log.cost?.totalCostUsd || 0);
    if (log.status === 'success') {
      totalGenerated++;
      totalCostUsd += cost;
    }

    if (log.dateKey === dateKey) {
      if (log.status === 'success') {
        todayGenerated++;
        todayCostUsd += cost;
        todayInputTokens += Number(log.cost?.tokens?.input || 0);
        todayOutputTokens +=
          Number(log.cost?.tokens?.imageOutput || 0) +
          Number(log.cost?.tokens?.textOutput || 0) +
          Number(log.cost?.tokens?.thoughts || 0);
      } else if (log.status === 'error') {
        todayFailed++;
      }
    }
  }

  // Count valid cached files currently present on disk
  let cachedPlaceCount = 0;
  for (const entry of Object.values(cacheMap)) {
    if (entry?.fileName && fs.existsSync(path.join(STORAGE_DIR, entry.fileName))) {
      cachedPlaceCount++;
    }
  }

  return {
    dateKey,
    cachedPlaceCount,
    today: {
      generated: todayGenerated,
      failed: todayFailed,
      costUsd: Math.round(todayCostUsd * 1_000_000) / 1_000_000,
      inputTokens: todayInputTokens,
      outputTokens: todayOutputTokens,
      remainingCount: Math.max(0, limits.dailyCountLimit - todayGenerated),
      remainingBudgetUsd: Math.max(0, Math.round((limits.dailyUsdLimit - todayCostUsd) * 1_000_000) / 1_000_000),
    },
    rateWindow: {
      lastMinuteRequests,
      lastHourRequests,
    },
    lifetime: {
      totalGenerated,
      totalCostUsd: Math.round(totalCostUsd * 1_000_000) / 1_000_000,
      totalLogEntries: logs.length,
    },
    limits,
  };
}

/**
 * Evaluates persistent rate limits & daily cost/count quotas before calling Gemini API.
 * Returns { allowed: true, stats } or { allowed: false, code, message, retryAfterSec, stats }.
 */
function checkGenerationAllowance() {
  const stats = getUsageStats();
  const { limits, today, rateWindow } = stats;

  if (rateWindow.lastMinuteRequests >= limits.perMinuteLimit) {
    return {
      allowed: false,
      code: 'RATE_LIMIT_MINUTE',
      retryAfterSec: 60,
      message: `Dakikalık görsel üretim limiti aşıldı (${limits.perMinuteLimit}/dk).`,
      stats,
    };
  }

  if (rateWindow.lastHourRequests >= limits.perHourLimit) {
    return {
      allowed: false,
      code: 'RATE_LIMIT_HOUR',
      retryAfterSec: 300,
      message: `Saatlik görsel üretim limiti aşıldı (${limits.perHourLimit}/saat).`,
      stats,
    };
  }

  if (today.generated >= limits.dailyCountLimit) {
    return {
      allowed: false,
      code: 'DAILY_QUOTA_EXCEEDED',
      retryAfterSec: 3600,
      message: `Günlük görsel üretim adedi limitine ulaşıldı (${today.generated}/${limits.dailyCountLimit}).`,
      stats,
    };
  }

  if (today.costUsd >= limits.dailyUsdLimit) {
    return {
      allowed: false,
      code: 'DAILY_BUDGET_EXCEEDED',
      retryAfterSec: 3600,
      message: `Günlük maliyet tavanına ulaşıldı ($${today.costUsd.toFixed(4)}/$${limits.dailyUsdLimit.toFixed(2)}).`,
      stats,
    };
  }

  return { allowed: true, stats };
}

module.exports = {
  STORAGE_DIR,
  CACHE_FILE,
  LOG_FILE,
  PUBLIC_URL_PREFIX,
  ensureDirs,
  readCacheMap,
  readGenerationLogs,
  getCachedPlaceImage,
  saveGeneratedPlaceImage,
  appendGenerationLog,
  getUsageStats,
  checkGenerationAllowance,
};
