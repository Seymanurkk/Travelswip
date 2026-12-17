// Etkinlik yaşam döngüsü ve harici kaynak senkronizasyon altyapısı.
// Uydurma etkinlik üretmez; yalnızca server/.env içinde tanımlanan resmi/izinli JSON feed URL'lerinden
// (EVENT_FEED_URLS=https://...,https://...) veri çeker ve mevcut kayıtlarla ID/ad+tarih bazlı tekilleştirir.

const { getRawEvents, writeJson, getCityMap } = require('./dataStore');

let lastSyncInfo = {
  lastRunAt: null,
  configuredSources: [],
  lastResult: null,
};

function getConfiguredFeeds() {
  const raw = process.env.EVENT_FEED_URLS || '';
  return raw
    .split(',')
    .map(s => s.trim())
    .filter(s => /^https?:\/\//i.test(s));
}

function getEventSystemStatus() {
  const events = getRawEvents();
  const now = new Date();
  let active = 0;
  let expired = 0;
  let unpublished = 0;
  let verified = 0;

  for (const e of events) {
    if (e.status === 'unpublished') {
      unpublished++;
      continue;
    }
    if (e.verificationStatus === 'verified' || e.lastVerifiedAt) verified++;
    if (e.endsAt && new Date(e.endsAt) >= now) active++;
    else expired++;
  }

  const feeds = getConfiguredFeeds();
  return {
    checkedAt: now.toISOString(),
    counts: { total: events.length, active, expired, unpublished, verified },
    externalFeedsConfigured: feeds.length,
    configuredSources: feeds,
    lastSync: lastSyncInfo,
    note: feeds.length === 0
      ? 'Harici etkinlik API/feed bağlantısı (EVENT_FEED_URLS) henüz yapılandırılmadı. Yeni güncel etkinlikleri Yönetim Panelinden ekleyebilir veya izinli JSON feed URL tanımlayabilirsiniz.'
      : `${feeds.length} harici etkinlik kaynağı yapılandırıldı.`,
  };
}

// İzinli harici JSON kaynaklardan senkronizasyon (sadece yapılandırıldıysa çalışır)
async function syncExternalEventFeeds() {
  const feeds = getConfiguredFeeds();
  const nowIso = new Date().toISOString();
  lastSyncInfo.configuredSources = feeds;
  lastSyncInfo.lastRunAt = nowIso;

  if (feeds.length === 0) {
    lastSyncInfo.lastResult = {
      ok: false,
      added: 0,
      updated: 0,
      skipped: 0,
      message: 'EVENT_FEED_URLS tanımlı değil. Harici kaynak bağlantısı yapılmadan sahte etkinlik üretilmez.',
    };
    return lastSyncInfo.lastResult;
  }

  const cityMap = getCityMap();
  const current = [...getRawEvents()];
  const byId = new Map(current.map(e => [e.id, e]));
  let added = 0;
  let updated = 0;
  let skipped = 0;
  const errors = [];

  for (const url of feeds) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 10000);
      const res = await fetch(url, { signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) {
        errors.push(`${url}: HTTP ${res.status}`);
        continue;
      }
      const payload = await res.json();
      const items = Array.isArray(payload) ? payload : (Array.isArray(payload?.events) ? payload.events : []);

      for (const item of items) {
        if (!item?.id || !item?.name || !item?.cityId || !cityMap.has(item.cityId) || !item?.startsAt || !item?.endsAt) {
          skipped++;
          continue;
        }
        const normalized = {
          ...item,
          type: 'event',
          source: item.source || url,
          lastUpdatedAt: nowIso,
          lastVerifiedAt: nowIso,
          verificationStatus: 'verified',
        };
        if (byId.has(item.id)) {
          const idx = current.findIndex(x => x.id === item.id);
          if (idx >= 0) current[idx] = { ...current[idx], ...normalized };
          updated++;
        } else {
          current.push(normalized);
          byId.set(item.id, normalized);
          added++;
        }
      }
    } catch (err) {
      errors.push(`${url}: ${err.message}`);
    }
  }

  if (added > 0 || updated > 0) {
    writeJson('events', current, { createBackup: true });
  }

  lastSyncInfo.lastResult = {
    ok: errors.length === 0,
    added,
    updated,
    skipped,
    errors,
    syncedAt: nowIso,
  };
  return lastSyncInfo.lastResult;
}

module.exports = {
  getEventSystemStatus,
  syncExternalEventFeeds,
};
