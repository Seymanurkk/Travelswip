/* ============================================================
   generate-places-ai.js
   ------------------------------------------------------------
   For every city without places, asks Gemini to generate ~10
   well-known tourist destinations and appends them to places.json.

     node generate-places-ai.js                  # all empty cities
     node generate-places-ai.js --limit=3        # only first N empty
     node generate-places-ai.js --only=adana,konya
     node generate-places-ai.js --dry-run        # preview, don't write
     node generate-places-ai.js --force          # also re-fill cities that already have places

   Resumable: ai-progress log written after each city.
   Image fields stay empty — run populate-images.js afterwards.
   ============================================================ */

require('dotenv').config({ path: __dirname + '/.env' })
const fs = require('fs')
const path = require('path')
const { GoogleGenerativeAI } = require('@google/generative-ai')

const PLACES_PATH = path.join(__dirname, 'data', 'places.json')
const CITIES_PATH = path.join(__dirname, 'data', 'cities.json')
const PROGRESS_PATH = path.join(__dirname, 'data', 'ai-generation-log.json')

const KEY = process.env.GEMINI_API_KEY
if (!KEY) { console.error('❌ GEMINI_API_KEY missing in server/.env'); process.exit(1) }

function arg(name, fallback) {
  const found = process.argv.slice(2).find((a) => a === `--${name}` || a.startsWith(`--${name}=`))
  if (!found) return fallback
  if (!found.includes('=')) return true
  return found.split('=').slice(1).join('=')
}
const DRY = !!arg('dry-run')
const FORCE = !!arg('force')
const LIMIT = parseInt(arg('limit', '0'), 10)
const ONLY = (arg('only', '') + '').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean)
const COUNT = parseInt(arg('count', '10'), 10)
const THROTTLE_MS = parseInt(arg('throttle', '5000'), 10) // 12 req/min

const PLACE_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      name: { type: 'string', description: 'Yerel/Türkçe yer adı' },
      category: {
        type: 'string',
        enum: ['museum', 'landmark', 'gallery', 'shopping', 'experience', 'park'],
      },
      tags: {
        type: 'array',
        items: { type: 'string' },
        description: 'Kısa Türkçe etiketler: tarih, doğa, müze, alışveriş, deniz, manzara vs.',
      },
      rating: { type: 'number' },
      priceLevel: { type: 'integer', description: '0=ücretsiz, 1=uygun, 2=pahalı' },
      duration: { type: 'integer', description: 'Tahmini süre (dakika)' },
      description: { type: 'string', description: '1-2 cümle Türkçe açıklama' },
      address: { type: 'string' },
      lat: { type: 'number' },
      lng: { type: 'number' },
      openTime: { type: 'string', description: 'HH:MM örn 09:00, sürekli açıksa 00:00' },
      closeTime: { type: 'string', description: 'HH:MM örn 18:00, sürekli açıksa 23:59' },
      bestTime: { type: 'string', enum: ['morning', 'afternoon', 'evening', 'any'] },
      priceStudent: { type: 'string', description: 'Öğrenci fiyatı, "Ücretsiz" veya "30 TL" gibi' },
      priceAdult: { type: 'string' },
      priceTourist: { type: 'string' },
      museumCardValid: { type: 'boolean' },
      whyVisit: {
        type: 'array',
        items: { type: 'string' },
        description: '3 kısa Türkçe sebep',
      },
      story: { type: 'string', description: '1-2 cümle Türkçe tarihçe' },
      visitTip: { type: 'string', description: '1 cümle Türkçe pratik ipucu' },
    },
    required: [
      'name', 'category', 'tags', 'rating', 'priceLevel', 'duration',
      'description', 'lat', 'lng', 'openTime', 'closeTime', 'bestTime',
      'priceStudent', 'priceAdult', 'priceTourist', 'museumCardValid',
      'whyVisit', 'story', 'visitTip',
    ],
  },
}

function buildPrompt(city, count) {
  return `Sen profesyonel bir Türkiye gezi rehberisin. ${city.name} ilinin (Türkiye) en popüler ${count} turistik yerini üret.

KURALLAR:
- Sadece GERÇEK, ünlü yerler. Uyduruk yer YASAK.
- Tüm yerler ${city.name} ili sınırları içinde olmalı.
- Çeşitlilik: müze, tarihi yer, doğa, alışveriş, park karışımı.
- Koordinatlar (lat/lng) Türkiye sınırları içinde olmalı (lat 36-42, lng 26-45 arası).
- Açıklamalar Türkçe, doğal, abartısız.
- whyVisit: 3 kısa madde — somut, ilgi çekici sebepler.
- price: TL cinsinden gerçekçi fiyat. Park, plaj, cami → "Ücretsiz". Müze → öğrenci/tam/turist farklı.
- Tag'ler küçük harf, Türkçe, virgülsüz. Örnek: ["tarih","mimari","manzara"]

JSON dizisi döndür, başka metin yazma.`
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function loadJson(p, fallback) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')) } catch { return fallback }
}
function saveJson(p, data) { fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8') }

function isInTurkey(lat, lng) {
  return typeof lat === 'number' && typeof lng === 'number'
    && lat >= 35.5 && lat <= 42.5 && lng >= 25.5 && lng <= 45.5
}

function normalizePlace(raw, cityId, nextId) {
  const tags = Array.isArray(raw.tags) ? raw.tags.filter((t) => typeof t === 'string') : []
  return {
    id: nextId,
    cityId,
    name: String(raw.name || '').trim(),
    category: raw.category || 'landmark',
    tags,
    rating: Number(raw.rating) || 4.3,
    priceLevel: Number(raw.priceLevel) || 0,
    duration: Number(raw.duration) || 60,
    image: '',
    description: String(raw.description || '').trim(),
    address: String(raw.address || '').trim(),
    lat: Number(raw.lat),
    lng: Number(raw.lng),
    openHours: `${raw.openTime || '09:00'}-${raw.closeTime || '18:00'}`,
    openTime: raw.openTime || '09:00',
    closeTime: raw.closeTime || '18:00',
    bestTime: raw.bestTime || 'any',
    price: {
      student: raw.priceStudent || 'Ücretsiz',
      adult: raw.priceAdult || 'Ücretsiz',
      tourist: raw.priceTourist || 'Ücretsiz',
    },
    museumCardValid: !!raw.museumCardValid,
    whyVisit: Array.isArray(raw.whyVisit) ? raw.whyVisit : [],
    story: String(raw.story || ''),
    visitTip: String(raw.visitTip || ''),
  }
}

async function generateForCity(model, city) {
  const prompt = buildPrompt(city, COUNT)
  const result = await model.generateContent({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: PLACE_SCHEMA,
      temperature: 0.6,
    },
  })
  const text = result.response.text()
  let parsed
  try { parsed = JSON.parse(text) } catch (e) {
    throw new Error('JSON parse failed: ' + e.message + ' :: ' + text.slice(0, 200))
  }
  if (!Array.isArray(parsed)) throw new Error('AI did not return an array')
  return parsed
}

async function main() {
  const places = loadJson(PLACES_PATH)
  const cities = loadJson(CITIES_PATH, [])
  const log = loadJson(PROGRESS_PATH, { completed: [], failed: [], skipped: [] })

  if (!Array.isArray(places) || !Array.isArray(cities)) {
    console.error('❌ data files invalid'); process.exit(1)
  }

  const counts = places.reduce((a, p) => { a[p.cityId] = (a[p.cityId] || 0) + 1; return a }, {})
  let candidates = cities.filter((c) => !c.isTour)
  if (ONLY.length) candidates = candidates.filter((c) => ONLY.includes(c.id))
  else if (!FORCE) candidates = candidates.filter((c) => !counts[c.id])
  if (LIMIT > 0) candidates = candidates.slice(0, LIMIT)

  console.log(`🤖 Generating ~${COUNT} places for ${candidates.length} cities (model: gemini-flash-latest)`)
  if (!candidates.length) { console.log('Nothing to do.'); return }

  const genAI = new GoogleGenerativeAI(KEY)
  const model = genAI.getGenerativeModel({ model: 'gemini-flash-latest' })

  let nextId = Math.max(...places.map((p) => p.id || 0), 151) + 1
  let added = 0
  let cityOk = 0
  let cityFail = 0

  for (let i = 0; i < candidates.length; i++) {
    const city = candidates[i]
    if (log.completed.includes(city.id) && !FORCE) {
      console.log(`[${i + 1}/${candidates.length}] ⏭  ${city.name} (already in log)`)
      continue
    }

    process.stdout.write(`[${i + 1}/${candidates.length}] ${city.name.padEnd(20)} `)
    let raws
    try {
      raws = await generateForCity(model, city)
    } catch (err) {
      const msg = (err.message || '').slice(0, 80)
      console.log(`❌ ${msg}`)
      log.failed.push({ id: city.id, msg, ts: Date.now() })
      cityFail++
      // 429 → wait longer
      if (/429|quota|rate/i.test(err.message || '')) {
        console.log('   ⏳ rate-limited, waiting 60s')
        await sleep(60000)
      } else {
        await sleep(THROTTLE_MS)
      }
      continue
    }

    const newPlaces = []
    let dropped = 0
    for (const r of raws) {
      if (!r.name || !isInTurkey(Number(r.lat), Number(r.lng))) { dropped++; continue }
      newPlaces.push(normalizePlace(r, city.id, nextId++))
    }

    if (!DRY) {
      places.push(...newPlaces)
      log.completed.push(city.id)
      saveJson(PLACES_PATH, places)
      saveJson(PROGRESS_PATH, log)
    }
    added += newPlaces.length
    cityOk++
    console.log(`✅ ${newPlaces.length} place(s)${dropped ? ` (${dropped} dropped)` : ''}`)
    await sleep(THROTTLE_MS)
  }

  console.log(`\n──────────────────────────────`)
  console.log(`cities ok:    ${cityOk}`)
  console.log(`cities fail:  ${cityFail}`)
  console.log(`places added: ${added}`)
  if (DRY) console.log('[DRY-RUN] no files written.')
  console.log('\nNext: node populate-images.js   (to fill image fields)')
}

main().catch((e) => { console.error('Fatal:', e); process.exit(1) })
