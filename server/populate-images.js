/* ============================================================
   populate-images.js  (v2 — Wikimedia, no API key needed)
   ------------------------------------------------------------
   Fills hero/secondary/atmosphere image URLs into places.json
   using the public Wikimedia Commons API. Geographic accuracy
   comes from including the city name in the search query.

     node populate-images.js                 # safe: skip rows that already have image
     node populate-images.js --force         # overwrite all 3 image fields
     node populate-images.js --only=hero     # roles: hero | secondary | atmosphere
     node populate-images.js --dry-run       # preview, don't write
     node populate-images.js --limit=20      # only process first N places (testing)

   Resume-safe: caches every successful Commons lookup to
   data/image-cache.json — re-runs after interruption skip
   work that was already fetched.
   ============================================================ */

const fs = require('fs')
const path = require('path')

const PLACES_PATH = path.join(__dirname, 'data', 'places.json')
const CITIES_PATH = path.join(__dirname, 'data', 'cities.json')
const CACHE_PATH = path.join(__dirname, 'data', 'image-cache.json')

const ROLE_TO_FIELD = {
  hero: 'image',
  secondary: 'secondaryImage',
  atmosphere: 'atmosphereImage',
}
const ALL_ROLES = ['hero', 'secondary', 'atmosphere']

function arg(name, fallback) {
  const found = process.argv.slice(2).find((a) => a === `--${name}` || a.startsWith(`--${name}=`))
  if (!found) return fallback
  if (!found.includes('=')) return true
  return found.split('=').slice(1).join('=')
}

const FORCE = !!arg('force')
const DRY_RUN = !!arg('dry-run')
const LIMIT = parseInt(arg('limit', '0'), 10)
const ONLY = (arg('only', '') + '').toLowerCase()
const ROLES = ONLY
  ? ONLY.split(',').map((r) => r.trim()).filter((r) => ALL_ROLES.includes(r))
  : ALL_ROLES
const THROTTLE_MS = parseInt(arg('throttle', '200'), 10)
const WIDTH = parseInt(arg('width', '1600'), 10)

if (!ROLES.length) {
  console.error('❌ Invalid --only. Use one or more of: hero, secondary, atmosphere')
  process.exit(1)
}

const FALLBACK_IMAGE =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/8/8a/Banner.svg/1200px-Banner.svg.png'

/* Skip filenames that are unlikely to be photos of the place */
const SKIP_RX = /\b(logo|coat[\s_-]?of[\s_-]?arms|map|plan|diagram|sketch|drawing|seal|flag|emblem|sticker|cartoon|infobox|stats|statistics|graph|chart|locator|location|elevation|topographic|crest|signature|svg|gif|panel|page|cover|book)\b/i
const ALLOWED_EXT_RX = /\.(jpe?g|png|webp)$/i

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function loadJson(p, fallback) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')) }
  catch { return fallback }
}
function saveJson(p, data) {
  fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8')
}

function urlForFile(fileTitle, width = WIDTH) {
  const name = fileTitle.replace(/^File:/, '').replace(/ /g, '_')
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=${width}`
}

async function commonsSearch(query, limit = 10) {
  const url =
    `https://commons.wikimedia.org/w/api.php?action=query&list=search` +
    `&srsearch=${encodeURIComponent(query)}` +
    `&srnamespace=6&srlimit=${limit}` +
    `&format=json&origin=*`
  const res = await fetch(url, { headers: { 'User-Agent': 'TravelSwipe/1.0 (image-populator)' } })
  if (!res.ok) throw new Error(`commons http ${res.status}`)
  const data = await res.json()
  return (data?.query?.search || []).map((x) => x.title)
}

async function wikipediaSummaryImage(title, lang = 'tr') {
  const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`
  const res = await fetch(url, { headers: { 'User-Agent': 'TravelSwipe/1.0' } })
  if (!res.ok) return null
  const data = await res.json()
  const img = data?.originalimage?.source || data?.thumbnail?.source
  if (!img) return null
  if (SKIP_RX.test(img)) return null
  return img
}

async function findImages(place, cityName) {
  const queries = [
    `${place.name} ${cityName}`,
    place.name,
    `${cityName} ${place.category}`,
  ].filter(Boolean)

  const pool = []
  const seen = new Set()

  for (const q of queries) {
    let results = []
    try {
      results = await commonsSearch(q, 10)
    } catch (err) {
      console.warn(`   ⚠️  commons search failed for "${q}": ${err.message}`)
    }
    for (const t of results) {
      if (seen.has(t)) continue
      seen.add(t)
      if (SKIP_RX.test(t)) continue
      if (!ALLOWED_EXT_RX.test(t)) continue
      pool.push(t)
    }
    if (pool.length >= 6) break
    await sleep(THROTTLE_MS)
  }

  if (pool.length === 0) {
    // Last resort — Wikipedia summary main image
    for (const lang of ['tr', 'en']) {
      const img = await wikipediaSummaryImage(place.name, lang)
      if (img) return { hero: img, secondary: img, atmosphere: img, source: `wp:${lang}` }
      await sleep(THROTTLE_MS)
    }
    return null
  }

  return {
    hero: urlForFile(pool[0]),
    secondary: urlForFile(pool[1] || pool[0]),
    atmosphere: urlForFile(pool[2] || pool[1] || pool[0]),
    source: 'commons',
    matched: pool.slice(0, 3),
  }
}

async function main() {
  const places = loadJson(PLACES_PATH)
  const cities = loadJson(CITIES_PATH, [])
  const cache = loadJson(CACHE_PATH, {})

  if (!Array.isArray(places)) {
    console.error('❌ places.json invalid'); process.exit(1)
  }

  const cityMap = new Map(cities.map((c) => [c.id, c.name]))

  console.log(`🎯 places=${places.length} roles=${ROLES.join(',')} force=${FORCE} dry=${DRY_RUN}${LIMIT ? ` limit=${LIMIT}` : ''}`)
  console.log()

  let processed = 0
  let updated = 0
  let cached = 0
  let skipped = 0
  let failed = 0
  let saveCounter = 0

  const todo = LIMIT > 0 ? places.slice(0, LIMIT) : places

  for (let i = 0; i < todo.length; i++) {
    const place = todo[i]
    const cityName = cityMap.get(place.cityId) || ''

    // Skip entirely if all requested fields already populated
    const needsWork = ROLES.some((r) => {
      const val = place[ROLE_TO_FIELD[r]]
      return FORCE || !val || typeof val !== 'string' || !val.startsWith('http')
    })
    if (!needsWork) {
      skipped++
      continue
    }

    processed++
    const cacheKey = `commons:${place.name}|${place.cityId}`
    let result = null

    if (cache[cacheKey] && !FORCE) {
      result = cache[cacheKey]
      cached++
    } else {
      try {
        result = await findImages(place, cityName)
        if (result) {
          cache[cacheKey] = result
        }
      } catch (err) {
        console.log(`[${i + 1}/${todo.length}] ❌ ${place.name}: ${err.message}`)
        failed++
        continue
      }
      if (!result) {
        console.log(`[${i + 1}/${todo.length}] ❌ ${place.name} — no result`)
        failed++
        continue
      }
    }

    let touched = 0
    for (const role of ROLES) {
      const field = ROLE_TO_FIELD[role]
      const existing = place[field]
      if (!FORCE && typeof existing === 'string' && existing.startsWith('http')) continue
      const url = result[role]
      if (url) {
        place[field] = url
        touched++
      }
    }
    if (touched) updated++

    const tag = result.source === 'commons' ? 'commons' : result.source
    console.log(`[${i + 1}/${todo.length}] ✅ ${place.name.padEnd(38)} → ${tag}${cache[cacheKey] && cached ? ' (cache)' : ''}`)

    if (!DRY_RUN && ++saveCounter >= 15) {
      saveCounter = 0
      saveJson(PLACES_PATH, places)
      saveJson(CACHE_PATH, cache)
    }
  }

  console.log('\n──────────────────────────────')
  console.log(`processed: ${processed}`)
  console.log(`updated:   ${updated}`)
  console.log(`from cache: ${cached}`)
  console.log(`skipped (already had values): ${skipped}`)
  console.log(`failed: ${failed}`)

  if (DRY_RUN) {
    console.log('\n[DRY-RUN] no files written.')
  } else {
    saveJson(PLACES_PATH, places)
    saveJson(CACHE_PATH, cache)
    console.log('\n✅ wrote', path.relative(process.cwd(), PLACES_PATH))
  }
}

main().catch((err) => { console.error('Fatal:', err); process.exit(1) })
