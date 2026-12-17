/* One-shot patch for places that populate-images.js couldn't resolve. */
const fs = require('fs')
const path = require('path')

const PLACES_PATH = path.join(__dirname, 'data', 'places.json')

const SKIP_RX = /\b(logo|coat[\s_-]?of[\s_-]?arms|map|plan|diagram|sketch|drawing|seal|flag|emblem|sticker|cartoon|infobox|stats|statistics|graph|chart|locator|location|elevation|topographic|crest|signature|svg|gif|panel|page|cover|book)\b/i
const ALLOWED_EXT_RX = /\.(jpe?g|png|webp)$/i

const MANUAL_QUERIES = {
  'Kaş Plajı ve Koyları': ['Kaş beach Antalya', 'Kas Antalya'],
  'Çanakkale Boğazı ve Feribot': ['Dardanelles strait', 'Çanakkale Boğazı'],
  'Çanakkale Kordon ve Saat Kulesi': ['Çanakkale Saat Kulesi', 'Canakkale clock tower'],
  'Çavuşin Köyü ve Kilisesi': ['Çavuşin', 'Cavusin Cappadocia'],
  'ATV Safari Turu': ['Cappadocia ATV', 'Göreme Cappadocia landscape'],
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function urlForFile(t, w = 1600) {
  const n = t.replace(/^File:/, '').replace(/ /g, '_')
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(n)}?width=${w}`
}

async function commonsSearch(q, limit = 10) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srnamespace=6&srlimit=${limit}&format=json&origin=*`
  const res = await fetch(url, { headers: { 'User-Agent': 'TravelSwipe/1.0' } })
  if (!res.ok) throw new Error('http ' + res.status)
  const data = await res.json()
  return (data?.query?.search || []).map((x) => x.title)
}

async function findFor(queries) {
  const pool = []
  const seen = new Set()
  for (const q of queries) {
    let results = []
    try { results = await commonsSearch(q, 10) } catch {}
    for (const t of results) {
      if (seen.has(t)) continue
      seen.add(t)
      if (SKIP_RX.test(t)) continue
      if (!ALLOWED_EXT_RX.test(t)) continue
      pool.push(t)
    }
    if (pool.length >= 3) break
    await sleep(200)
  }
  if (!pool.length) return null
  return {
    hero: urlForFile(pool[0]),
    secondary: urlForFile(pool[1] || pool[0]),
    atmosphere: urlForFile(pool[2] || pool[1] || pool[0]),
  }
}

async function main() {
  const places = JSON.parse(fs.readFileSync(PLACES_PATH, 'utf8'))
  let fixed = 0
  for (const place of places) {
    const queries = MANUAL_QUERIES[place.name]
    if (!queries) continue
    if (place.image && place.image.includes('Special:FilePath')) continue
    console.log(`→ ${place.name}`)
    const r = await findFor(queries)
    if (!r) { console.log('  ❌ still no result'); continue }
    place.image = r.hero
    place.secondaryImage = r.secondary
    place.atmosphereImage = r.atmosphere
    fixed++
    console.log(`  ✅ ${r.hero}`)
  }
  fs.writeFileSync(PLACES_PATH, JSON.stringify(places, null, 2), 'utf8')
  console.log(`\nfixed ${fixed} places`)
}

main().catch((e) => { console.error(e); process.exit(1) })
