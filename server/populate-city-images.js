/* ============================================================
   populate-city-images.js
   ------------------------------------------------------------
   Fills `image` field of every city in cities.json from
   Wikimedia Commons. No API key required.

     node populate-city-images.js          # only fill empty .image
     node populate-city-images.js --force  # overwrite all
     node populate-city-images.js --dry-run
   ============================================================ */

const fs = require('fs')
const path = require('path')

const CITIES_PATH = path.join(__dirname, 'data', 'cities.json')

const FORCE = process.argv.includes('--force')
const DRY = process.argv.includes('--dry-run')
const THROTTLE_MS = 200
const WIDTH = 1600

const SKIP_RX = /\b(logo|coat[\s_-]?of[\s_-]?arms|map|plan|diagram|sketch|drawing|seal|flag|emblem|sticker|cartoon|infobox|stats|statistics|graph|chart|locator|location|elevation|topographic|crest|signature|svg|gif|panel|page|cover|book|table|wikidata|nuvola)\b/i
const ALLOWED_EXT_RX = /\.(jpe?g|png|webp)$/i

/* Manual queries override per id (curated for reliability/iconic shot) */
const MANUAL = {
  istanbul:       'Bosphorus Istanbul',
  ankara:         'Anitkabir Ankara',
  izmir:          'Konak Square Izmir clock tower',
  kapadokya:      'Cappadocia hot air balloons',
  antalya:        'Antalya Kaleici old harbor',
  canakkale:      'Canakkale clock tower waterfront',
  doguturu:       'Mount Ararat Turkey',
  karadenizturu:  'Sumela Monastery Trabzon',

  /* Provinces with iconic landmarks rather than generic city shots */
  adana:          'Sabanci Central Mosque Adana',
  adiyaman:       'Mount Nemrut Nemrut Dagi',
  afyonkarahisar: 'Afyonkarahisar Castle Afyon',
  agri:           'Mount Ararat Agri',
  aksaray:        'Ihlara Valley Aksaray',
  amasya:         'Amasya Ottoman houses Yesilirmak',
  ardahan:        'Cildir Lake Ardahan',
  artvin:         'Karagol Artvin',
  aydin:          'Didyma Aydin Apollo',
  balikesir:      'Ayvalik Cunda Balikesir',
  bartin:         'Amasra Bartin',
  batman:         'Hasankeyf Batman',
  bayburt:        'Bayburt Castle',
  bilecik:        'Sogut Bilecik Osman Gazi',
  bingol:         'Bingol mountains plateau',
  bitlis:         'Bitlis Castle Nemrut Crater Lake',
  bolu:           'Abant Lake Bolu',
  burdur:         'Salda Lake Burdur',
  bursa:          'Bursa Grand Mosque Ulu Cami',
  cankiri:        'Cankiri Castle salt mine',
  corum:          'Hattusa Bogazkale Corum',
  denizli:        'Pamukkale travertines Denizli',
  diyarbakir:     'Diyarbakir city walls',
  duzce:          'Duzce Akcakoca beach',
  edirne:         'Selimiye Mosque Edirne',
  elazig:         'Harput Citadel Elazig',
  erzincan:       'Munzur Valley Erzincan',
  erzurum:        'Erzurum Twin Minaret Madrasa',
  eskisehir:      'Odunpazari Eskisehir',
  gaziantep:      'Gaziantep Zeugma mosaic museum',
  giresun:        'Giresun island castle',
  gumushane:      'Karaca Cave Gumushane',
  hakkari:        'Cilo Mountains Hakkari',
  hatay:          'Antakya Hatay Habibi Neccar',
  igdir:          'Mount Ararat Igdir',
  isparta:        'Isparta lavender fields Kuyucak',
  kahramanmaras:  'Kahramanmaras Castle',
  karabuk:        'Safranbolu houses Karabuk',
  karaman:        'Karaman Castle Hatuniye Madrasa',
  kars:           'Ani ruins Kars',
  kastamonu:      'Kastamonu Castle Ottoman houses',
  kayseri:        'Mount Erciyes Kayseri',
  kilis:          'Kilis Tekye Mosque',
  kirikkale:      'Kirikkale Kapulukaya Dam',
  kirklareli:     'Kirklareli Igneada longoz forest',
  kirsehir:       'Cacabey Madrasa Kirsehir',
  kocaeli:        'Sapanca Lake Kocaeli',
  konya:          'Mevlana Museum Konya',
  kutahya:        'Kutahya Castle ceramics',
  malatya:        'Malatya Aslantepe',
  manisa:         'Manisa Murat II Mosque',
  mardin:         'Mardin old town stone houses',
  mersin:         'Mersin Cennet Cehennem cave',
  mugla:          'Mugla Bodrum Castle Saint Peter',
  mus:            'Mus plain Murat river',
  nevsehir:       'Goreme Cappadocia Nevsehir',
  nigde:          'Aladaglar mountains Nigde',
  ordu:           'Boztepe Ordu cable car',
  osmaniye:       'Karatepe Aslantas Osmaniye',
  rize:           'Ayder Plateau Rize',
  sakarya:        'Sapanca Lake Sakarya',
  samsun:         'Samsun Ataturk monument Bandirma',
  sanliurfa:      'Gobeklitepe Sanliurfa',
  siirt:          'Siirt Botan Valley',
  sinop:          'Sinop Castle harbor',
  sirnak:         'Cudi Mountain Sirnak',
  sivas:          'Divrigi Great Mosque Sivas',
  tekirdag:       'Tekirdag Rakoczi Museum',
  tokat:          'Tokat Castle Ottoman houses',
  trabzon:        'Sumela Monastery Trabzon',
  tunceli:        'Munzur Valley Tunceli',
  usak:           'Usak Blaundus ruins',
  van:            'Akdamar Island Van Lake',
  yalova:         'Yalova Ataturk Mansion',
  yozgat:         'Yozgat Camlik National Park',
  zonguldak:      'Filyos Zonguldak coast',
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function urlFor(t, w = WIDTH) {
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

async function findOne(queries) {
  const seen = new Set()
  for (const q of queries) {
    let results = []
    try { results = await commonsSearch(q, 8) } catch {}
    for (const t of results) {
      if (seen.has(t)) continue
      seen.add(t)
      if (SKIP_RX.test(t)) continue
      if (!ALLOWED_EXT_RX.test(t)) continue
      return urlFor(t)
    }
    await sleep(THROTTLE_MS)
  }
  return null
}

async function main() {
  const cities = JSON.parse(fs.readFileSync(CITIES_PATH, 'utf8'))
  let updated = 0, skipped = 0, failed = 0

  for (let i = 0; i < cities.length; i++) {
    const c = cities[i]
    if (!FORCE && c.image && c.image.startsWith('http')) { skipped++; continue }

    const queries = [
      MANUAL[c.id],
      `${c.name} Turkey landmark`,
      `${c.name} Türkiye`,
      `${c.name}`,
    ].filter(Boolean)

    const url = await findOne(queries)
    if (!url) {
      console.log(`[${i + 1}/${cities.length}] ❌ ${c.name}`)
      failed++
      continue
    }
    c.image = url
    updated++
    console.log(`[${i + 1}/${cities.length}] ✅ ${c.name.padEnd(20)} ${url.substring(58, 110)}…`)

    if (!DRY && (i + 1) % 10 === 0) {
      fs.writeFileSync(CITIES_PATH, JSON.stringify(cities, null, 2), 'utf8')
    }
  }

  console.log(`\nupdated: ${updated} | skipped: ${skipped} | failed: ${failed}`)
  if (!DRY) {
    fs.writeFileSync(CITIES_PATH, JSON.stringify(cities, null, 2), 'utf8')
    console.log('✅ wrote cities.json')
  }
}

main().catch((e) => { console.error(e); process.exit(1) })
