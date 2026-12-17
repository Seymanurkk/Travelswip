// Attaches Bubilet 2026 category & city-tier average price benchmarks to server/data/events.json.
// Preserves free events (isFree: true) and existing ticket details without breaking schemas.

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const EVENTS_FILE = path.join(DATA_DIR, 'events.json');
const BENCHMARKS_FILE = path.join(DATA_DIR, 'event-price-benchmarks.json');

function resolveCityTier(cityId, benchmarks) {
  if (benchmarks.cityTiers.istanbul.cities.includes(cityId)) return 'istanbul';
  if (benchmarks.cityTiers.major.cities.includes(cityId)) return 'major';
  return 'anatolia';
}

function main() {
  const events = JSON.parse(fs.readFileSync(EVENTS_FILE, 'utf8'));
  const benchmarks = JSON.parse(fs.readFileSync(BENCHMARKS_FILE, 'utf8'));

  let enriched = 0;
  let freePreserved = 0;
  const byCategory = {};

  for (const ev of events) {
    const cat = ev.category || 'concert';
    const catEntry = benchmarks.categories[cat] || benchmarks.categories.concert;
    const tier = resolveCityTier(ev.cityId, benchmarks);
    const range = catEntry.tiers[tier] || catEntry.tiers.anatolia;

    ev.priceBenchmark = {
      min: range.min,
      avg: range.avg,
      max: range.max,
      currency: benchmarks.currency,
      cityTier: tier,
      categoryLabel: catEntry.label,
      source: benchmarks.source,
      updatedAt: benchmarks.updatedAt,
    };

    if (ev.price?.isFree) {
      freePreserved++;
    } else {
      ev.price = {
        ...(ev.price || {}),
        from: ev.price?.from ?? range.min,
        average: range.avg,
        rangeText: `${range.min}–${range.max} TL (Ort. ${range.avg} TL)`,
        currency: 'TRY',
        isFree: false,
      };
    }

    enriched++;
    byCategory[cat] = (byCategory[cat] || 0) + 1;
  }

  const tmp = `${EVENTS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(events, null, 2), 'utf8');
  fs.renameSync(tmp, EVENTS_FILE);

  console.log(JSON.stringify({ totalEvents: events.length, enriched, freePreserved, byCategory }, null, 2));
}

main();
