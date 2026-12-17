import { useState, useRef, useEffect, useMemo } from 'react'
import { FALLBACK_IMAGE } from '../lib/getPlaceImage'

// Haversine — iki koordinat arası km
function haversineKm(lat1, lng1, lat2, lng2) {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return Infinity
  const R = 6371
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(a))
}

/* ============================================================
   PREMIUM CARD — UNIFIED DESIGN SYSTEM
   ----------------------------------------------------------------
   - Image dominant (~75% visual weight)
   - Glass info panel anchored bottom (~25%)
   - Vibe-driven subtle tint (no per-place styling)
   - Fully data-driven from `place`
   - Spring entrance, drag tilt, animated exit
   ============================================================ */

const CATEGORY_LABELS = {
  museum: 'Müze',
  landmark: 'Tarihi Yer',
  gallery: 'Galeri',
  shopping: 'Alışveriş',
  experience: 'Deneyim',
  park: 'Park',
  // Event categories
  concert: 'Konser',
  workshop: 'Atölye',
  festival: 'Festival',
  exhibition: 'Sergi',
  performance: 'Gösteri',
  sports: 'Spor',
  cinema: 'Sinema',
  comedy: 'Komedi',
}

// Etkinlik kategorisi → renk paleti (vibe sistemini bypass eder)
const EVENT_CATEGORY_VIBES = {
  concert:     { glow: 'rgba(168, 85, 247, 0.30)', accent: '#A855F7' }, // mor
  workshop:    { glow: 'rgba(245, 158, 11, 0.28)', accent: '#F59E0B' }, // amber
  festival:    { glow: 'rgba(236, 72, 153, 0.30)', accent: '#EC4899' }, // pembe
  exhibition:  { glow: 'rgba(59, 130, 246, 0.28)', accent: '#3B82F6' }, // mavi
  performance: { glow: 'rgba(6, 182, 212, 0.28)',  accent: '#06B6D4' }, // cyan
  sports:      { glow: 'rgba(16, 185, 129, 0.28)', accent: '#10B981' }, // yeşil
  cinema:      { glow: 'rgba(99, 102, 241, 0.28)', accent: '#6366F1' }, // indigo
  comedy:      { glow: 'rgba(239, 68, 68, 0.28)',  accent: '#EF4444' }, // kırmızı
}

const TR_DAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt']
const TR_MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']

// whyVisit eksikse kategori bazlı fallback "Neden Gitmelisin?" metinleri
const FALLBACK_REASONS_BY_CATEGORY = {
  // Yerler
  museum:      ['Tarih ve kültürün eşsiz izlerini bir arada gör', 'Yıllara meydan okuyan eserlerle göz şöleni', 'Şehrin köklerini en doğru anlama fırsatı'],
  landmark:    ['Şehrin sembolü olan ikonik bir yapı', 'Eşsiz mimari ve panoramik manzara', 'Fotoğraf için unutulmaz bir nokta'],
  park:        ['Doğa içinde huzur dolu mola', 'Yürüyüş ve dinlenme için ideal', 'Çocuklarla kaliteli aile zamanı'],
  gallery:     ['Çağdaş ve klasik sanatın buluşması', 'Sanat tutkunları için özenle seçilmiş eserler', 'Sıcak ve ilham verici atmosfer'],
  experience:  ['Şehri farklı bir gözle keşfet', 'Hayatın renklerini yakından yaşa', 'Anlatılır değil, yaşanır anılar'],
  shopping:    ['Yerel ve global markaları bir arada bul', 'Hediye için zengin seçenek', 'Mola için kafe ve restoranlar'],
  // Etkinlikler
  concert:     ['Sevdiğin sanatçıyı canlı izleme fırsatı', 'Müzik dolu unutulmaz bir gece', 'Arkadaşlarla paylaşılacak harika anı'],
  workshop:    ['Profesyonel eşliğinde yeni bir beceri öğren', 'Yaptığın eseri eve götürme keyfi', 'Yeni insanlarla tanışma fırsatı'],
  festival:    ['Şehrin bu sezonun en büyük buluşması', 'Müzik, lezzet ve eğlence bir arada', 'Açıkhava festivali atmosferi'],
  exhibition:  ['Eşsiz sanat eserlerini yakından gör', 'Kültürel olarak zenginleştirici bir gezi', 'Fotoğraf için ilham veren mekanlar'],
  performance: ['Yetenekli sanatçıların sahne performansı', 'Sahne sanatlarının en güzel örneklerinden', 'Hayatın stresinden uzak kültürel mola'],
  sports:      ['Aktif ve enerjik bir gün geçir', 'Doğa ile iç içe spor keyfi', 'Yeni insanlarla tanışmak için ideal'],
  cinema:      ['Yıldızlar altında film keyfi', 'Klasik ya da yeni filmler büyük perdede', 'Romantik bir akşam için mükemmel'],
  comedy:      ['Bol kahkaha ve stres atma garantisi', 'Yetenekli komedyenler sahnede', 'Arkadaşlarla eğlenceli bir gece'],
  default:     ['Kaçırılmaması gereken eşsiz bir deneyim', 'Şehrin ruhunu yansıtan özel bir mekan', 'Unutulmaz anılar yakalama fırsatı'],
}

// İpucu için kategori bazlı fallback metinleri
const FALLBACK_TIPS_BY_CATEGORY = {
  museum:      'Sabah erken saatlerde git — kalabalık az, ışık güzel olur. Müzekart varsa yanında getir.',
  landmark:    'Gün batımına yakın gel — fotoğraflar altın tonlara bürünür ve atmosfer büyüleyici olur.',
  park:        'Hafta içi gün ortası en sakin saat. Yanında su ve yürüyüş ayakkabıları olsun.',
  gallery:     'Açılışın hemen sonrası en sakin zaman. Sergi rehberinden faydalan, çok şey öğrenirsin.',
  experience:  'Erkenden rezervasyon yap — popüler dönemler hızla doluyor. Yanında ilave gardırop fikri iyi olur.',
  shopping:    'Hafta içi sabah saatlerinde git — kalabalık olmaz, indirim takvimine de göz at.',
  concert:     'Salon kapısı açılır açılmaz iç — iyi yer kapma şansın artar. Erken metroyu yakala.',
  workshop:    'Erkenden gel ve rahat kıyafet giy. Yaptığın eseri ertesi gün almak isteyebilirsin.',
  festival:    'Şapka ve su şişesi yanında olsun. Kalabalıktan kaçınmak için akşam saatlerini tercih et.',
  exhibition:  'Hafta içi öğleden sonra en sakin zaman. Telefonunda rehber sesli anlatımı varsa kullan.',
  performance: 'Salon kapısı kapanmadan en az 15 dakika önce yerinde ol. Cep telefonunu kapat.',
  sports:      'Yanına yedek su ve ufak atıştırmalık al. Hafif kıyafet ve uygun ayakkabı şart.',
  cinema:      'Battaniye ya da hafif bir hırka getir — açıkhavada akşam serin olabilir.',
  comedy:      '18+ gösterim olabilir. Erken gel, ön sıralar hızla dolar — atmosfer için ideal.',
  default:     'Erken saatlerde gitmen daha rahat olur. Hava durumuna göre uygun kıyafet tercih et.',
}

// "Neden Gitmelisin?" için 3 madde başına ikon + başlık (kategori bazlı)
const REASON_TEMPLATES = {
  museum:      [{ emoji: '🏛️', title: 'Tarihin Kalbi' },     { emoji: '🌍', title: 'Eşsiz Atmosfer' },   { emoji: '📸', title: 'Fotoğraf Noktası' }],
  landmark:    [{ emoji: '🏛️', title: 'İkonik Yapı' },       { emoji: '📜', title: 'Tarihsel Önem' },    { emoji: '📸', title: 'Fotoğraf Noktası' }],
  park:        [{ emoji: '🌳', title: 'Doğal Güzellik' },    { emoji: '🌅', title: 'Manzara' },          { emoji: '🚶', title: 'Yürüyüş Keyfi' }],
  gallery:     [{ emoji: '🎨', title: 'Sanat Kültürü' },     { emoji: '🖼️', title: 'Eserler' },          { emoji: '✨', title: 'Atmosfer' }],
  experience:  [{ emoji: '✨', title: 'Eşsiz Deneyim' },     { emoji: '🎉', title: 'Eğlence' },          { emoji: '📸', title: 'Anılar' }],
  shopping:    [{ emoji: '🛍️', title: 'Alışveriş' },         { emoji: '☕', title: 'Mola Yerleri' },     { emoji: '🎁', title: 'Hediyelik' }],
  // Etkinlikler
  concert:     [{ emoji: '🎤', title: 'Sahne Performansı' }, { emoji: '🎵', title: 'Canlı Müzik' },      { emoji: '🎉', title: 'Atmosfer' }],
  workshop:    [{ emoji: '🎨', title: 'El Becerisi' },       { emoji: '👥', title: 'Sosyal Deneyim' },   { emoji: '🎁', title: 'Eve Götür' }],
  festival:    [{ emoji: '🎉', title: 'Festival Coşkusu' },  { emoji: '🍽️', title: 'Lezzetler' },        { emoji: '🎵', title: 'Canlı Müzik' }],
  exhibition:  [{ emoji: '🖼️', title: 'Sanat Eserleri' },    { emoji: '📜', title: 'Kültür' },            { emoji: '📸', title: 'Fotoğraf' }],
  performance: [{ emoji: '🎭', title: 'Sahne Sanatı' },      { emoji: '✨', title: 'Eşsiz Anlar' },       { emoji: '🎵', title: 'Canlı Performans' }],
  sports:      [{ emoji: '🏃', title: 'Aktif Hayat' },       { emoji: '🌿', title: 'Doğa İçinde' },       { emoji: '👥', title: 'Sosyal' }],
  cinema:      [{ emoji: '🎬', title: 'Sinema Keyfi' },      { emoji: '🌌', title: 'Açıkhava' },          { emoji: '🍿', title: 'Atmosfer' }],
  comedy:      [{ emoji: '😄', title: 'Kahkaha Garantili' }, { emoji: '🎤', title: 'Canlı Stand-up' },    { emoji: '🍻', title: 'Akşam Eğlencesi' }],
  default:     [{ emoji: '⭐', title: 'Öne Çıkan Yer' },     { emoji: '🌟', title: 'Eşsiz Atmosfer' },    { emoji: '📸', title: 'Fotoğraf Noktası' }],
}

function formatEventDate(iso) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  const today = new Date()
  const tomorrow = new Date(today)
  tomorrow.setDate(today.getDate() + 1)
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
  let day
  if (sameDay(d, today)) day = 'Bugün'
  else if (sameDay(d, tomorrow)) day = 'Yarın'
  else day = `${d.getDate()} ${TR_MONTHS[d.getMonth()]} ${TR_DAYS[d.getDay()]}`
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return { day, time, full: `${day} · ${time}` }
}

function formatPrice(price) {
  if (!price) return 'Ücretsiz'
  if (price.isFree) return 'Ücretsiz'
  if (price.from != null) return `${price.from} ${price.currency === 'TRY' ? 'TL' : price.currency}`
  return null
}

/* ----------------- VIBE SYSTEM ----------------- */

const VIBE_STYLES = {
  historical: { glow: 'rgba(245, 158, 11, 0.20)', accent: '#F59E0B' }, // warm gold
  nature:     { glow: 'rgba(39, 174, 96, 0.20)',  accent: '#27AE60' }, // soft green
  city:       { glow: 'rgba(99, 102, 241, 0.20)', accent: '#6366F1' }, // cool blue
  romantic:   { glow: 'rgba(236, 72, 153, 0.20)', accent: '#EC4899' }, // pink/purple
  default:    { glow: 'rgba(148, 163, 184, 0.12)', accent: '#94A3B8' },
}

const VIBE_RULES = [
  { vibe: 'romantic',   tags: ['romantik', 'günbatımı', 'manzara'] },
  { vibe: 'historical', tags: ['tarih', 'antik', 'müze', 'osmanlı', 'ottoman', 'anıt', 'kale', 'saray', 'cami', 'kilise', 'arkeoloji'], categories: ['museum', 'landmark'] },
  { vibe: 'nature',     tags: ['doğa', 'park', 'yeşil', 'bahçe', 'orman', 'göl', 'deniz', 'dağ', 'şelale'], categories: ['park'] },
  { vibe: 'city',       tags: ['modern', 'şehir', 'alışveriş', 'avm', 'plaza', 'mall'], categories: ['shopping'] },
]

function inferVibe(place) {
  if (place?.vibe && VIBE_STYLES[place.vibe]) return place.vibe
  const tags = (Array.isArray(place?.tags) ? place.tags : []).map((t) => String(t).toLowerCase())
  const cat = place?.category
  for (const rule of VIBE_RULES) {
    if (rule.tags?.some((kw) => tags.some((t) => t.includes(kw)))) return rule.vibe
    if (rule.categories?.includes(cat)) return rule.vibe
  }
  return 'default'
}

/* ----------------- HELPERS ----------------- */

function isCurrentlyClosed(openTime, closeTime) {
  if (!openTime || !closeTime) return false
  if (openTime === '00:00' && closeTime === '23:59') return false
  const now = new Date()
  const cur = now.getHours() * 60 + now.getMinutes()
  const [oh, om] = openTime.split(':').map(Number)
  const [ch, cm] = closeTime.split(':').map(Number)
  const open = oh * 60 + om
  const close = ch * 60 + cm
  if (close < open) return cur >= close && cur < open
  return cur < open || cur >= close
}

function openMap(lat, lng) {
  window.open(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`, '_blank')
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)) }

const EXIT_DURATION = 340
const GLOW_RANGE = 200

/* ----------------- COMPONENT ----------------- */

export default function PremiumCard({ place, cityName, allPlaces, cardStyle, swipeDirection, exitDir, offset, handlers, onLikeShortcut, onShowDetail }) {
  const panelRef = useRef(null)

  // Dışarıdan (info butonu) detay sayfasını açma event'i dinle
  useEffect(() => {
    const handler = () => onShowDetail?.(place)
    window.addEventListener('travelswipe:toggle-expand', handler)
    return () => window.removeEventListener('travelswipe:toggle-expand', handler)
  }, [place, onShowDetail])

  // Etkinlik mi yer mi?
  const isEvent = place?.type === 'event' || !!place?.startsAt
  const eventDate = isEvent ? formatEventDate(place.startsAt) : null
  const eventPrice = isEvent ? formatPrice(place.price) : null

  // Vibe — etkinlikse kategoriye, değilse içeriğe göre
  const v = isEvent && EVENT_CATEGORY_VIBES[place.category]
    ? EVENT_CATEGORY_VIBES[place.category]
    : VIBE_STYLES[inferVibe(place)]

  const closed = !isEvent && isCurrentlyClosed(place.openTime, place.closeTime)
  const priceObj = !isEvent && place.price && typeof place.price === 'object' ? place.price : null
  const priceDisplay = priceObj ? priceObj.adult : (place.price || 'Ücretsiz')
  const tags = Array.isArray(place.tags) ? place.tags : []

  /* exit animation */
  const exiting = !!exitDir
  const exitStyle = exiting
    ? {
        transform: `translate3d(${exitDir === 'right' ? 130 : -130}vw, -36px, 0) rotate(${exitDir === 'right' ? 22 : -22}deg)`,
        opacity: 0,
        transition: `transform ${EXIT_DURATION}ms cubic-bezier(0.32, 0.72, 0, 1), opacity ${EXIT_DURATION}ms ease-out`,
        cursor: 'default',
        touchAction: 'none',
        willChange: 'transform',
      }
    : null

  /* drag-reactive directional glow */
  const dx = offset?.x || 0
  const intent = clamp(dx / GLOW_RANGE, -1, 1)
  const dragGlow = intent === 0
    ? null
    : intent > 0
      ? `0 0 0 1px rgba(39, 174, 96, ${0.25 + intent * 0.45}), 0 0 ${28 + intent * 60}px ${intent * 14}px rgba(39, 174, 96, ${0.18 + intent * 0.35})`
      : `0 0 0 1px rgba(231, 76, 60, ${0.25 + (-intent) * 0.45}), 0 0 ${28 + (-intent) * 60}px ${(-intent) * 14}px rgba(231, 76, 60, ${0.18 + (-intent) * 0.35})`

  const baseStyle = exitStyle || cardStyle
  const finalStyle = {
    ...baseStyle,
    ...(dragGlow && !exiting ? { boxShadow: dragGlow } : {}),
    width: '100%',
    maxWidth: '380px',
    height: 'min(540px, 70vh)',
  }

  const liveDirection = !exiting && swipeDirection

  return (
    <div className="absolute inset-0 flex items-center justify-center px-4">
      <div
        className={`relative rounded-[28px] overflow-hidden ${dragGlow ? '' : 'shadow-card'} select-none ${exiting ? '' : 'animate-card-enter'}`}
        style={finalStyle}
        {...(exiting ? {} : handlers)}
      >
        {/* IMAGE — full bleed, dominant, with subtle Ken Burns */}
        <div className="absolute inset-0 overflow-hidden">
          <img
            src={place.image || FALLBACK_IMAGE}
            alt={place.name}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none animate-ken-burns"
            draggable={false}
            onError={(e) => {
              if (e.currentTarget.src !== FALLBACK_IMAGE) {
                e.currentTarget.src = FALLBACK_IMAGE
              }
            }}
          />
        </div>

        {/* CINEMATIC GRADIENT — deep bottom fade + top haze */}
        <div className="absolute inset-0 bg-gradient-to-t from-[#04060C] via-[#04060C]/55 via-30% to-transparent to-65% pointer-events-none" />
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/50 via-black/20 to-transparent pointer-events-none" />

        {/* VIBE GLOW — subtle tinted light from top */}
        <div
          className="absolute inset-x-0 top-0 h-2/3 pointer-events-none mix-blend-screen"
          style={{ background: `radial-gradient(70% 100% at 50% 0%, ${v.glow} 0%, transparent 70%)` }}
        />

        {/* TOP INNER HIGHLIGHT — premium glass edge */}
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/22 to-transparent pointer-events-none" />

        {/* SWIPE STAMPS */}
        {liveDirection === 'right' && (
          <div className="absolute top-10 left-6 border-[2.5px] border-accent text-accent t-title px-4 py-1.5 rounded-2xl rotate-[-10deg] z-20 backdrop-blur-md bg-accent/[0.10]"
            style={{ letterSpacing: '0.18em' }}>
            BEĞEN
          </div>
        )}
        {liveDirection === 'left' && (
          <div className="absolute top-10 right-6 border-[2.5px] border-secondary text-secondary t-title px-4 py-1.5 rounded-2xl rotate-[10deg] z-20 backdrop-blur-md bg-secondary/[0.10]"
            style={{ letterSpacing: '0.18em' }}>
            GEÇ
          </div>
        )}

        {/* TOP BADGES — sadece kalp (referansa uygun, temiz) + etkinlik tarih rozeti */}
        <div className="absolute top-4 left-4 right-4 flex justify-between items-start z-10">
          <div className="flex flex-col items-start gap-1.5">
            {/* AI üretimi görsel ayrımı (yalnızca gerçek fotoğraf olmadığında görünür) */}
            {place.isAiGenerated && (
              <span
                title="Bu görsel gerçek fotoğraf eksik olduğu için yapay zekâ ile temsili olarak üretilmiştir"
                className="inline-flex items-center gap-1 text-white/90 text-[10px] font-semibold tracking-wide px-2.5 py-1 rounded-full backdrop-blur-md"
                style={{
                  background: 'rgba(15, 23, 42, 0.58)',
                  border: '1px solid rgba(255, 255, 255, 0.22)',
                }}
              >
                <span aria-hidden="true">✨</span>
                AI Temsili Görsel
              </span>
            )}
            {/* Etkinlik tarih rozeti sola al */}
            {isEvent && eventDate && (
              <span
                className="text-white text-[11px] font-bold px-2.5 py-1 rounded-full backdrop-blur-md"
                style={{
                  background: `${v.accent}30`,
                  border: `1px solid ${v.accent}`,
                  boxShadow: `0 0 16px -4px ${v.glow}`,
                }}
              >
                {eventDate.full}
              </span>
            )}
          </div>
          {/* Heart fav — sadece bu, temiz görünüm */}
          <button
            onClick={(e) => { e.stopPropagation(); onLikeShortcut?.() }}
            aria-label="Beğen"
            className="w-10 h-10 rounded-full flex items-center justify-center transition-all hover:scale-110 active:scale-95"
            style={{
              background: 'rgba(255, 255, 255, 0.18)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              border: '1px solid rgba(255, 255, 255, 0.30)',
              boxShadow: '0 4px 16px -4px rgba(0,0,0,0.3), inset 0 1px 0 0 rgba(255,255,255,0.20)',
            }}
          >
            <svg className="w-[18px] h-[18px] text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 016.364 0L12 7.636l1.318-1.318a4.5 4.5 0 116.364 6.364L12 20.364l-7.682-7.682a4.5 4.5 0 010-6.364z" />
            </svg>
          </button>
        </div>

        {/* BOTTOM INFO PANEL — premium glass + dramatic gradient */}
        <div
          ref={panelRef}
          className="absolute bottom-0 left-0 right-0 z-10 overflow-y-auto scrollbar-none"
          style={{
            background:
              'linear-gradient(180deg, rgba(4,6,12,0) 0%, rgba(4,6,12,0.45) 8%, rgba(4,6,12,0.85) 25%, rgba(4,6,12,0.96) 55%, rgba(4,6,12,0.99) 100%)',
            backdropFilter: 'blur(2px)',
            WebkitBackdropFilter: 'blur(2px)',
            maxHeight: '78%',
          }}
        >
          <div className="px-6 pb-6 pt-5">
            {/* Location chip — pembe pin (referansla birebir) */}
            {(isEvent ? place.venueName : cityName) && (
              <div className="flex items-center gap-1.5 mb-2">
                <svg className="w-3.5 h-3.5" fill="#ec4899" viewBox="0 0 24 24" stroke="#ec4899" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <circle cx="12" cy="11" r="2.5" fill="#ffffff" stroke="none" />
                </svg>
                <span className="text-[11.5px] font-bold tracking-[0.16em]" style={{ color: '#ec4899' }}>
                  {(isEvent ? place.venueName : cityName).toUpperCase()}
                </span>
              </div>
            )}

            {/* Title — cinematic display */}
            <h2 className="text-white font-bold leading-[1.05] tracking-[-0.03em]"
              style={{ fontSize: isEvent ? '26px' : '30px', textShadow: '0 2px 24px rgba(0,0,0,0.5)' }}>
              {place.name}
            </h2>

            {/* Subtitle — kısa açıklama (referansa uygun) */}
            {(place.subtitle || place.description) && (
              <p className="text-white/75 text-[13px] leading-snug mt-2 line-clamp-2">
                {place.subtitle || place.description}
              </p>
            )}

            {/* Meta row — sadece 3 ana chip (referansa uygun, temiz) */}
            <div className="flex items-center gap-1.5 flex-wrap mt-3">
              <MetaChip>
                <svg className="w-3 h-3 opacity-70" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
                </svg>
                {place.duration} dk
              </MetaChip>
              {tags[0] && <MetaChip tone="ghost">{tags[0]}</MetaChip>}
              {place.rating != null && (
                <MetaChip>
                  <span style={{ color: '#F59E0B' }}>★</span> {place.rating}
                </MetaChip>
              )}
            </div>

            {/* "Kısaca" preview kart → tıklayınca detay sayfasına gider */}
            {true && (
              <button
                onClick={(e) => { e.stopPropagation(); onShowDetail?.(place) }}
                className="mt-4 w-full text-left rounded-2xl px-3.5 py-3 border flex items-center gap-3 active:scale-[0.99] hover:bg-white/[0.08] transition group"
                style={{
                  background: 'linear-gradient(135deg, rgba(168,85,247,0.16) 0%, rgba(99,102,241,0.10) 100%)',
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                  borderColor: 'rgba(168,85,247,0.40)',
                  boxShadow: '0 0 28px -8px rgba(168,85,247,0.50), inset 0 1px 0 rgba(255,255,255,0.10), 0 8px 22px -8px rgba(0,0,0,0.55)',
                }}
              >
                <span className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{
                        background: 'linear-gradient(135deg, rgba(168,85,247,0.45) 0%, rgba(124,58,237,0.30) 100%)',
                        border: '1px solid rgba(168,85,247,0.50)',
                        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)',
                      }}>
                  <span className="text-white text-[15px]">✨</span>
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-white font-bold text-[13px] leading-none mb-1">Kısaca</p>
                  <p className="text-white/75 text-[11.5px] leading-snug line-clamp-2">
                    {place.story
                      || place.description
                      || place.subtitle
                      || 'Detayları görmek için dokun'}
                  </p>
                </div>
                <svg className="w-4 h-4 text-white/60 flex-shrink-0 group-hover:translate-x-0.5 group-hover:text-white transition-all" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            )}

          </div>
        </div>
      </div>
    </div>
  )
}

/* ----------------- SUB-COMPONENTS ----------------- */

function SmartHint({ emoji, title, text }) {
  return (
    <div className="flex items-start gap-2.5 py-1">
      <span className="text-base flex-shrink-0 mt-0.5">{emoji}</span>
      <div className="flex-1 min-w-0">
        <p className="text-white text-[12px] font-semibold leading-tight">{title}</p>
        <p className="text-white/55 text-[11px] leading-snug mt-0.5">{text}</p>
      </div>
    </div>
  )
}

function NearbyMiniCard({ item, accent }) {
  const dist = item._distance < 1
    ? `${Math.round(item._distance * 1000)} m`
    : `${item._distance.toFixed(1)} km`
  const isEvent = item.type === 'event' || !!item.startsAt
  return (
    <div
      className="relative w-[110px] flex-shrink-0 rounded-2xl overflow-hidden border bg-white/[0.04]"
      style={{ borderColor: 'rgba(255,255,255,0.10)' }}
    >
      <div className="relative w-full h-[80px] overflow-hidden">
        <img
          src={item.image}
          alt={item.name}
          className="w-full h-full object-cover"
          onError={(e) => { e.target.style.display = 'none' }}
        />
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(180deg, rgba(0,0,0,0.05) 50%, rgba(0,0,0,0.55) 100%)',
        }} />
        {/* Mesafe badge */}
        <div
          className="absolute top-1 right-1 text-[9px] font-bold text-white px-1.5 py-0.5 rounded-md backdrop-blur-md"
          style={{ background: `${accent}cc`, border: `1px solid ${accent}` }}
        >
          {dist}
        </div>
      </div>
      <div className="p-1.5">
        <p className="text-white text-[11px] font-semibold leading-tight line-clamp-2 min-h-[26px]">
          {item.name}
        </p>
        {item.rating != null && (
          <div className="flex items-center gap-0.5 mt-0.5">
            <svg className="w-2.5 h-2.5 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
            <span className="text-[9px] text-white/65 font-semibold">{item.rating}</span>
            {isEvent && <span className="text-[8px] text-white/35 ml-auto">🎟️</span>}
          </div>
        )}
      </div>
    </div>
  )
}

function MetaChip({ children, tone = 'solid' }) {
  const styles = {
    solid: { bg: 'rgba(255,255,255,0.10)', color: '#ffffff', border: 'rgba(255,255,255,0.18)' },
    ghost: { bg: 'rgba(255,255,255,0.06)', color: 'rgba(255,255,255,0.78)', border: 'rgba(255,255,255,0.14)' },
    gold:  { bg: 'rgba(245,158,11,0.18)', color: '#FCD34D', border: 'rgba(245,158,11,0.45)' },
  }
  const s = styles[tone] || styles.solid
  return (
    <span
      className="text-[12.5px] font-semibold px-3 py-1.5 rounded-full inline-flex items-center gap-1.5"
      style={{
        background: s.bg,
        color: s.color,
        border: `1px solid ${s.border}`,
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10), 0 4px 12px -4px rgba(0,0,0,0.45)',
      }}
    >
      {children}
    </span>
  )
}

function InfoRow({ label, children }) {
  return (
    <div>
      <p className="t-micro text-white/40 mb-1">{label}</p>
      <p className="t-body text-white/85">{children}</p>
    </div>
  )
}

function PriceCell({ icon, label, value }) {
  return (
    <div className="text-center py-2.5 px-1">
      <p className="text-[9px] text-white/40 mb-0.5 tracking-[0.16em]">{icon} {label.toUpperCase()}</p>
      <p className="text-[11px] text-white font-semibold leading-tight">{value}</p>
    </div>
  )
}
