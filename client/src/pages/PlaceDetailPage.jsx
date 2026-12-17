import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  toggleFavoritePlace,
  isPlaceFavorited,
  recordRecentPlace,
} from '../lib/storage'
import { buildGoogleMapsPlaceUrl, openInGoogleMaps } from '../lib/maps'
import { FALLBACK_IMAGE } from '../lib/getPlaceImage'

/* ============================================================
   PLACE DETAIL PAGE — kart tıklayınca açılan tam ekran detay
   - Hero görsel
   - Neden Gitmelisin? (3 kart)
   - Kısa Tarih
   - İpuçları
   - Sosyal Kanıt
   - Rotama Ekle / Haritada Gör
   ============================================================ */

const TR_DAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt']
const TR_MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']

const FALLBACK_REASONS_BY_CATEGORY = {
  museum:      ['Tarih ve kültürün eşsiz izlerini bir arada gör', 'Yıllara meydan okuyan eserlerle göz şöleni', 'Şehrin köklerini en doğru anlama fırsatı'],
  landmark:    ['Şehrin sembolü olan ikonik bir yapı', 'Eşsiz mimari ve panoramik manzara', 'Fotoğraf için unutulmaz bir nokta'],
  park:        ['Doğa içinde huzur dolu mola', 'Yürüyüş ve dinlenme için ideal', 'Çocuklarla kaliteli aile zamanı'],
  gallery:     ['Çağdaş ve klasik sanatın buluşması', 'Sanat tutkunları için özenle seçilmiş eserler', 'Sıcak ve ilham verici atmosfer'],
  experience:  ['Şehri farklı bir gözle keşfet', 'Hayatın renklerini yakından yaşa', 'Anlatılır değil, yaşanır anılar'],
  shopping:    ['Yerel ve global markaları bir arada bul', 'Hediye için zengin seçenek', 'Mola için kafe ve restoranlar'],
  concert:     ['Sevdiğin sanatçıyı canlı izleme fırsatı', 'Müzik dolu unutulmaz bir gece', 'Arkadaşlarla paylaşılacak harika anı'],
  workshop:    ['Profesyonel eşliğinde yeni bir beceri öğren', 'Yaptığın eseri eve götürme keyfi', 'Yeni insanlarla tanışma fırsatı'],
  festival:    ['Şehrin bu sezonun en büyük buluşması', 'Müzik, lezzet ve eğlence bir arada', 'Açıkhava festivali atmosferi'],
  exhibition:  ['Eşsiz sanat eserlerini yakından gör', 'Kültürel olarak zenginleştirici bir gezi', 'Fotoğraf için ilham veren mekanlar'],
  performance: ['Yetenekli sanatçıların sahne performansı', 'Sahne sanatlarının en güzel örneklerinden', 'Hayatın stresinden uzak kültürel mola'],
  default:     ['Kaçırılmaması gereken eşsiz bir deneyim', 'Şehrin ruhunu yansıtan özel bir mekan', 'Unutulmaz anılar yakalama fırsatı'],
}

const REASON_TEMPLATES = {
  museum:      [{ emoji: '🏛️', title: 'Tarihin Kalbi' },     { emoji: '🌍', title: 'Eşsiz Atmosfer' },   { emoji: '📸', title: 'Fotoğraf Noktası' }],
  landmark:    [{ emoji: '🏛️', title: 'İkonik Yapı' },       { emoji: '📜', title: 'Tarihsel Önem' },    { emoji: '📸', title: 'Fotoğraf Noktası' }],
  park:        [{ emoji: '🌳', title: 'Doğal Güzellik' },    { emoji: '🌅', title: 'Manzara' },          { emoji: '🚶', title: 'Yürüyüş Keyfi' }],
  gallery:     [{ emoji: '🎨', title: 'Sanat Kültürü' },     { emoji: '🖼️', title: 'Eserler' },          { emoji: '✨', title: 'Atmosfer' }],
  experience:  [{ emoji: '✨', title: 'Eşsiz Deneyim' },     { emoji: '🎉', title: 'Eğlence' },          { emoji: '📸', title: 'Anılar' }],
  shopping:    [{ emoji: '🛍️', title: 'Alışveriş' },         { emoji: '☕', title: 'Mola Yerleri' },     { emoji: '🎁', title: 'Hediyelik' }],
  concert:     [{ emoji: '🎤', title: 'Sahne Performansı' }, { emoji: '🎵', title: 'Canlı Müzik' },      { emoji: '🎉', title: 'Atmosfer' }],
  workshop:    [{ emoji: '🎨', title: 'El Becerisi' },       { emoji: '👥', title: 'Sosyal Deneyim' },   { emoji: '🎁', title: 'Eve Götür' }],
  festival:    [{ emoji: '🎉', title: 'Festival Coşkusu' },  { emoji: '🍽️', title: 'Lezzetler' },        { emoji: '🎵', title: 'Canlı Müzik' }],
  exhibition:  [{ emoji: '🖼️', title: 'Sanat Eserleri' },    { emoji: '📜', title: 'Kültür' },           { emoji: '📸', title: 'Fotoğraf' }],
  performance: [{ emoji: '🎭', title: 'Sahne Sanatı' },      { emoji: '✨', title: 'Eşsiz Anlar' },      { emoji: '🎵', title: 'Canlı Performans' }],
  default:     [{ emoji: '⭐', title: 'Öne Çıkan Yer' },     { emoji: '🌟', title: 'Eşsiz Atmosfer' },   { emoji: '📸', title: 'Fotoğraf Noktası' }],
}

const FALLBACK_TIPS_BY_CATEGORY = {
  museum: [
    { icon: '🌅', title: 'Sabah erken git',         desc: 'Kalabalıktan kaçınmak için açılış saatinde gitmeni öneririz.', bg: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)', glow: 'rgba(245,158,11,0.45)' },
    { icon: '💳', title: 'Müzekart ile giriş yap',  desc: 'Müzekart\'ın varsa gösterip sıra beklemeden giriş yapabilirsin.', bg: 'linear-gradient(135deg, #10B981 0%, #059669 100%)', glow: 'rgba(16,185,129,0.45)' },
    { icon: '⬆️', title: 'Üst katı kaçırma',       desc: 'Üst kattaki galeri bölümü muhteşem bir manzara sunar.', bg: 'linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)', glow: 'rgba(168,85,247,0.45)' },
  ],
  landmark: [
    { icon: '🌅', title: 'Gün batımına yakın gel',  desc: 'Altın saat fotoğrafları için en iyi zaman.', bg: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)', glow: 'rgba(245,158,11,0.45)' },
    { icon: '📸', title: 'Yandan fotoğraf çek',     desc: 'Klasik açıdan ziyade yan profilden çekim daha etkileyici.', bg: 'linear-gradient(135deg, #EC4899 0%, #DB2777 100%)', glow: 'rgba(236,72,153,0.45)' },
    { icon: '👟', title: 'Rahat ayakkabı giy',      desc: 'Çevresinde yürünecek çok yer var, hazırlıklı ol.', bg: 'linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)', glow: 'rgba(168,85,247,0.45)' },
  ],
  default: [
    { icon: '🌅', title: 'Sabah erken git',           desc: 'Kalabalıktan kaçınmak için açılışa yakın saatlerde tercih et.', bg: 'linear-gradient(135deg, #F59E0B 0%, #D97706 100%)', glow: 'rgba(245,158,11,0.45)' },
    { icon: '📸', title: 'Fotoğraf için ışığı bekle', desc: 'Doğal ışık atmosferi tamamen değiştirir.', bg: 'linear-gradient(135deg, #10B981 0%, #059669 100%)', glow: 'rgba(16,185,129,0.45)' },
    { icon: '💡', title: 'İpucu',                     desc: 'Erken saatlerde ziyaret deneyimi daha keyifli olur.', bg: 'linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)', glow: 'rgba(168,85,247,0.45)' },
  ],
}

const REASON_COLORS = [
  { bg: 'linear-gradient(135deg, #7C3AED 0%, #A855F7 100%)', glow: 'rgba(168,85,247,0.45)' },
  { bg: 'linear-gradient(135deg, #DB2777 0%, #EC4899 100%)', glow: 'rgba(236,72,153,0.45)' },
  { bg: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)', glow: 'rgba(59,130,246,0.45)' },
]

function formatEventDate(iso) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return `${d.getDate()} ${TR_MONTHS[d.getMonth()]} ${TR_DAYS[d.getDay()]} · ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`
}

function openMap(lat, lng, name) {
  openInGoogleMaps(buildGoogleMapsPlaceUrl(lat, lng, name))
}

export default function PlaceDetailPage({ place, cityName, onBack, onAddToRoute }) {
  const [isFav, setIsFav] = useState(() => (place ? isPlaceFavorited(place.id) : false))
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!place) return
    setIsFav(isPlaceFavorited(place.id))
    recordRecentPlace(place, cityName)
  }, [place?.id, cityName])

  const showToast = (msg) => {
    setToast(msg)
    setTimeout(() => setToast(''), 2000)
  }

  const handleToggleFav = () => {
    if (!place) return
    toggleFavoritePlace({ ...place, cityName: cityName || place.cityName || '' })
    const next = isPlaceFavorited(place.id)
    setIsFav(next)
    showToast(next ? 'Favorilere eklendi ♥' : 'Favorilerden çıkarıldı')
  }

  const handleShare = async () => {
    if (!place) return
    const url = place.googleMapsUrl || buildGoogleMapsPlaceUrl(place.lat, place.lng, place.name)
    const text = `${place.name}${cityName ? ` (${cityName})` : ''} — TravelSwipe`
    if (navigator.share) {
      try { await navigator.share({ title: text, text: place.description || text, url }) } catch {}
    } else {
      try { await navigator.clipboard.writeText(`${text} ${url}`); showToast('Bağlantı kopyalandı ✓') } catch {}
    }
  }
  // ESC ile kapat
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onBack?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBack])

  const isEvent = place?.type === 'event' || !!place?.startsAt
  const eventDate = isEvent ? formatEventDate(place.startsAt) : null

  const reasons = useMemo(() => {
    return (place?.whyVisit && place.whyVisit.length > 0)
      ? place.whyVisit
      : (FALLBACK_REASONS_BY_CATEGORY[place?.category] || FALLBACK_REASONS_BY_CATEGORY.default)
  }, [place])

  const tips = useMemo(() => {
    return FALLBACK_TIPS_BY_CATEGORY[place?.category] || FALLBACK_TIPS_BY_CATEGORY.default
  }, [place])

  if (!place) return null

  // Portal ile DIRECT body'ye render et — parent overflow/transform kısıtlamasını bypass et
  return createPortal(
    /* TAM EKRAN DETAY SAYFASI — referansla birebir (centered container) */
    <div className="fixed inset-0 z-[6000] bg-[#04060c] text-white flex flex-col animate-fade-in" style={{ height: '100vh' }}>

      {/* Scroll wrapper — premium mor/pembe scrollbar (her zaman görünür) */}
      <div className="scrollbar-premium flex-1 min-h-0 overflow-y-scroll overscroll-contain">

      {/* ═══ ANA CONTAINER — max-w-2xl, mobile-first, ortalı ═══ */}
      <div className="max-w-2xl mx-auto pb-32">

      {/* ═══ HERO — premium büyük + title overlay (referansla birebir) ═══ */}
      <div className="relative h-[340px] rounded-b-[32px] overflow-hidden flex-shrink-0 mx-3 mt-3"
           style={{ boxShadow: '0 24px 60px -16px rgba(0,0,0,0.7), 0 0 80px -20px rgba(168,85,247,0.30)' }}>
        <img
          src={place.image || FALLBACK_IMAGE}
          alt={place.name}
          className="absolute inset-0 w-full h-full object-cover"
          onError={(e) => {
            if (e.currentTarget.src !== FALLBACK_IMAGE) {
              e.currentTarget.src = FALLBACK_IMAGE
            }
          }}
        />
        {/* Spec gradient overlay — bg-gradient-to-t from-black/85 via-black/30 to-black/40 */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-black/40 pointer-events-none" />

        {/* Top bar — Geri + Paylaş + Favori (overlay) */}
        <div className="absolute top-0 left-0 right-0 px-5 pt-5 flex items-center justify-between z-10">
          <button
            onClick={onBack}
            className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md border border-white/15 text-white flex items-center justify-center active:scale-95 transition"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={handleShare}
              aria-label="Paylaş"
              className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md border border-white/15 text-white flex items-center justify-center active:scale-95 transition"
            >
              <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4M4 14v4a2 2 0 002 2h12a2 2 0 002-2v-4" />
              </svg>
            </button>
            <button
              onClick={handleToggleFav}
              aria-label="Favorilere ekle"
              className="w-11 h-11 rounded-full text-white flex items-center justify-center active:scale-95 transition"
              style={isFav ? {
                background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
                boxShadow: '0 6px 18px -2px rgba(236,72,153,0.55), inset 0 1px 0 rgba(255,255,255,0.20)',
              } : {
                background: 'rgba(0,0,0,0.45)',
                border: '1px solid rgba(255,255,255,0.18)',
              }}
            >
              <svg className="w-[18px] h-[18px]" fill={isFav ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
              </svg>
            </button>
          </div>
        </div>

        {/* TITLE OVERLAY — referansla birebir, fotoğrafın altında */}
        <div className="absolute bottom-0 left-0 right-0 px-6 pb-6 z-10">
          {place.isAiGenerated && (
            <div className="mb-2">
              <span
                title="Bu görsel gerçek fotoğraf eksik olduğu için yapay zekâ ile temsili olarak üretilmiştir"
                className="inline-flex items-center gap-1 text-white/90 text-[10px] font-semibold tracking-wide px-2.5 py-1 rounded-full backdrop-blur-md"
                style={{
                  background: 'rgba(15, 23, 42, 0.62)',
                  border: '1px solid rgba(255, 255, 255, 0.22)',
                }}
              >
                <span aria-hidden="true">✨</span>
                AI Temsili Görsel
              </span>
            </div>
          )}
          {cityName && (
            <p className="inline-flex items-center gap-1.5 text-[12px] font-bold tracking-[0.18em] mb-2" style={{ color: '#ec4899' }}>
              <svg className="w-3.5 h-3.5" fill="#ec4899" viewBox="0 0 24 24" stroke="#ec4899" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <circle cx="12" cy="11" r="2.5" fill="#ffffff" stroke="none" />
              </svg>
              {cityName.toUpperCase()}
            </p>
          )}
          <h1 className="font-bold text-white tracking-tight leading-[1.0]"
              style={{ fontSize: '40px', textShadow: '0 4px 28px rgba(0,0,0,0.85), 0 2px 8px rgba(0,0,0,0.6)' }}>
            {place.name}
          </h1>
        </div>
      </div>

      {/* ═══ CHIP'LER — hero altında, premium glass ═══ */}
      <div className="px-4 pt-7 pb-2 flex-shrink-0">

        {/* 4 BADGE — premium glass grid (referansla birebir) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {place.duration && (
            <Badge icon={
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" />
              </svg>
            } iconColor="#c084fc" value={`${place.duration} dk`} label="Tahmini Süre" />
          )}
          {!isEvent && (place.openTime || place.closeTime) && (
            <Badge icon={
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
            } iconColor="#34d399" value="Her gün" label={`${place.openTime || '09:00'} - ${place.closeTime || '18:00'}`} />
          )}
          {place.rating != null && (
            <Badge icon={<span className="text-[16px] leading-none">★</span>} iconColor="#fbbf24" value={String(place.rating)} label="Puan" />
          )}
          {place.museumCardValid ? (
            <Badge icon={
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <rect x="3" y="6" width="18" height="12" rx="2"/>
                <path d="M3 10h18"/>
              </svg>
            } iconColor="#60a5fa" value="Müzekart" label="Geçerli" />
          ) : (place.price?.adult || place.price?.isFree || place.price?.from != null) ? (
            <Badge icon={<span className="text-[15px] leading-none">💳</span>} iconColor="#60a5fa"
              value={place.price?.isFree ? 'Ücretsiz' : (place.price?.adult || `${place.price?.from} TL`)}
              label="Tahmini Ücret"
            />
          ) : null}
        </div>
      </div>

      {/* ═══ İÇERİK — section'lar arası geniş gap (nefes alsın) ═══ */}
      <div className="px-4 pt-8 space-y-8">

        {/* NEDEN GİTMELİSİN — 3 sütunlu grid */}
        <div>
          <h3 className="text-white font-bold text-[18px] tracking-tight flex items-center gap-2">
            <span className="text-[16px]">💜</span>
            Neden Gitmelisin?
          </h3>
          <div className="h-[2px] rounded-full mt-1.5 mb-3" style={{
            background: 'linear-gradient(90deg, #A855F7 0%, #EC4899 100%)',
            width: '52%',
            boxShadow: '0 0 12px rgba(168,85,247,0.5)',
          }} />
          <div className="grid grid-cols-3 gap-2.5">
            {reasons.slice(0, 3).map((reason, i) => {
              const tpl = REASON_TEMPLATES[place.category]?.[i] || REASON_TEMPLATES.default[i]
              const c = REASON_COLORS[i % 3]
              return (
                <div key={i} className="rounded-2xl p-3 border flex flex-col"
                     style={{ background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.08)', backdropFilter: 'blur(8px)' }}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-2"
                       style={{ background: c.bg, boxShadow: `0 6px 18px -4px ${c.glow}` }}>
                    <span className="text-[18px] leading-none">{tpl.emoji}</span>
                  </div>
                  <h4 className="text-white font-semibold text-[12.5px] leading-tight">{tpl.title}</h4>
                  <p className="text-white/65 text-[10.5px] leading-snug mt-1 line-clamp-3">{reason}</p>
                </div>
              )
            })}
          </div>
        </div>

        {/* KISA TARİH */}
        {(place.historicalInfo || place.story || place.description) && (
          <div>
            <h3 className="text-white font-bold text-[16px] tracking-tight flex items-center gap-2 mb-2.5">
              <span className="text-[14px]">📜</span>
              Tarihi Bilgi
            </h3>
            <div className="rounded-2xl p-3.5 border flex flex-col gap-2.5"
                 style={{ background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.08)' }}>
              <div className="flex gap-3">
                <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                     style={{
                       background: 'linear-gradient(135deg, #92400E 0%, #78350F 100%)',
                       boxShadow: '0 4px 14px -4px rgba(146,64,14,0.5), inset 0 1px 0 rgba(255,255,255,0.10)',
                     }}>
                  <span className="text-amber-100 text-[22px]" style={{ fontFamily: 'serif', fontStyle: 'italic' }}>
                    {(place.name || 'A').charAt(0)}
                  </span>
                </div>
                <p className="text-white/80 text-[12.5px] leading-relaxed flex-1">
                  {place.historicalInfo || place.story || place.description}
                </p>
              </div>
              {place.wikipediaUrl && (
                <a
                  href={place.wikipediaUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="self-end text-[11px] font-medium text-amber-300/90 hover:text-amber-200 underline"
                >
                  Wikipedia kaynağını gör →
                </a>
              )}
            </div>
          </div>
        )}

        {/* İPUÇLARI */}
        <div>
          <h3 className="text-white font-bold text-[16px] tracking-tight flex items-center gap-2 mb-2.5">
            <span className="text-[14px]">💡</span>
            İpuçları
          </h3>
          <div className="space-y-2">
            {place.visitTip && (
              <div className="rounded-2xl p-3 border flex items-start gap-3"
                   style={{ background: 'rgba(168,85,247,0.10)', borderColor: 'rgba(168,85,247,0.35)' }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                     style={{ background: 'linear-gradient(135deg, #A855F7 0%, #EC4899 100%)' }}>
                  <span className="text-[16px] leading-none">✨</span>
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <h4 className="text-white font-semibold text-[13px] leading-tight">Özel Ziyaret İpucu</h4>
                  <p className="text-white/80 text-[12px] leading-snug mt-0.5">{place.visitTip}</p>
                </div>
              </div>
            )}
            {tips.map((t, i) => (
              <div key={i} className="rounded-2xl p-3 border flex items-start gap-3"
                   style={{ background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.08)' }}>
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                     style={{ background: t.bg, boxShadow: `0 6px 18px -4px ${t.glow}` }}>
                  <span className="text-[16px] leading-none">{t.icon}</span>
                </div>
                <div className="min-w-0 flex-1 pt-0.5">
                  <h4 className="text-white font-semibold text-[13px] leading-tight">{t.title}</h4>
                  <p className="text-white/60 text-[11.5px] leading-snug mt-0.5">{t.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* PRATİK BİLGİLER: Adres, Bilet, Fotoğraflar & Veri Doğrulama */}
        <div className="space-y-3">
          {(place.address || place.venueAddress || place.district || place.bestTime || eventDate) && (
            <div className="rounded-2xl p-4 border border-white/10 bg-white/[0.04] space-y-2.5">
              <h3 className="text-white font-bold text-[15px] flex items-center gap-2">
                <span>📍</span> Konum & Ziyaret Bilgileri
              </h3>
              {(place.address || place.venueAddress) && (
                <p className="text-white/75 text-[12.5px] leading-relaxed">
                  <span className="text-white/45">Adres: </span>{place.address || place.venueAddress}
                </p>
              )}
              {place.district && (
                <p className="text-white/75 text-[12.5px]">
                  <span className="text-white/45">İlçe: </span>{place.district}
                </p>
              )}
              {place.phone && (
                <p className="text-white/80 text-[12.5px]">
                  <span className="text-white/45">Telefon: </span>
                  <a href={`tel:${place.phone.replace(/\s+/g, '')}`} className="text-emerald-300 hover:text-emerald-200 underline">
                    {place.phone}
                  </a>
                </p>
              )}
              {place.website && (
                <p className="text-white/75 text-[12.5px] truncate">
                  <span className="text-white/45">Web: </span>
                  <a href={place.website} target="_blank" rel="noopener noreferrer" className="text-sky-300 hover:text-sky-200 underline">
                    {place.website.replace(/^https?:\/\//i, '')}
                  </a>
                </p>
              )}
              {eventDate && (
                <p className="text-purple-200 text-[12.5px] font-medium">
                  <span className="text-white/45">Tarih & Saat: </span>{eventDate}
                </p>
              )}
              {place.bestTime && (
                <p className="text-white/75 text-[12.5px]">
                  <span className="text-white/45">En Uygun Zaman: </span>
                  {place.bestTime === 'morning' ? 'Sabah' : place.bestTime === 'afternoon' ? 'Öğleden Sonra' : place.bestTime === 'sunset' ? 'Gün Batımı' : place.bestTime === 'evening' ? 'Akşam' : place.bestTime}
                </p>
              )}
              {place.price && typeof place.price === 'object' && !isEvent && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex flex-wrap gap-2">
                    {place.price.student && <span className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.06] text-white/80">Öğrenci: {place.price.student}</span>}
                    {place.price.adult && <span className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.06] text-white/80">Yetişkin: {place.price.adult}</span>}
                    {place.price.tourist && <span className="text-[11px] px-2.5 py-1 rounded-lg bg-white/[0.06] text-white/80">Yabancı: {place.price.tourist}</span>}
                  </div>
                  {place.priceSource && (
                    <p className="text-[10.5px] text-white/45">Ücret kaynağı: {place.priceSource}</p>
                  )}
                </div>
              )}
              {isEvent && place.priceBenchmark && (
                <div className="rounded-xl p-2.5 bg-purple-500/10 border border-purple-400/25 space-y-0.5 mt-1">
                  <p className="text-[12px] text-purple-200 font-semibold">
                    Ortalama Bilet Aralığı: {place.priceBenchmark.min}–{place.priceBenchmark.max} TL (Ort. {place.priceBenchmark.avg} TL)
                  </p>
                  <p className="text-[10.5px] text-white/50">
                    Kaynak: {place.priceBenchmark.source}
                  </p>
                </div>
              )}
              {(place.ticketUrl || place.reservationUrl) && (
                <a
                  href={place.ticketUrl || place.reservationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-purple-300 hover:text-purple-200 underline pt-1"
                >
                  🎟️ Bilet / Rezervasyon Sayfası →
                </a>
              )}
            </div>
          )}

          {/* Ek Fotoğraflar */}
          {(place.secondaryImage || place.atmosphereImage) && (
            <div className="grid grid-cols-2 gap-2.5">
              {[place.secondaryImage, place.atmosphereImage].filter(Boolean).map((img, i) => (
                <div key={i} className="h-36 rounded-2xl overflow-hidden border border-white/10 bg-white/[0.03]">
                  <img src={img} alt={`${place.name} ${i + 2}`} loading="lazy" className="w-full h-full object-cover" onError={(e) => { e.target.style.display = 'none' }} />
                </div>
              ))}
            </div>
          )}

          {/* Veri Kaynağı & Doğrulama Şeffaflığı */}
          <div className="rounded-2xl p-3.5 border border-white/10 bg-white/[0.03] flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] text-white/50">
                Veri Kaynağı: <span className="text-white/75">{place.source || place.dataSource || 'Yerel Katalog'}</span>
              </p>
              <p className="text-[10.5px] text-white/45 mt-0.5">
                {place.lastVerifiedAt || place.lastUpdatedAt
                  ? `Son doğrulama: ${new Date(place.lastVerifiedAt || place.lastUpdatedAt).toLocaleDateString('tr-TR')}`
                  : 'Son doğrulama tarihi henüz girilmedi'}
              </p>
              {Array.isArray(place.missingFields) && place.missingFields.length > 0 && (
                <p className="text-[10px] text-amber-300/80 mt-1">
                  Eksik alanlar: {place.missingFields.join(', ')}
                </p>
              )}
            </div>
            <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full flex-shrink-0 border ${
              place.verificationStatus === 'verified'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                : 'bg-amber-500/15 text-amber-300 border-amber-400/30'
            }`}>
              {place.verificationStatus === 'verified' ? '✓ Doğrulandı' : 'Doğrulama Bekliyor'}
            </span>
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed left-1/2 bottom-36 -translate-x-1/2 px-4 py-2 bg-[#161229]/95 border border-purple-400/35 text-white text-[12px] rounded-full shadow-2xl z-[6100]">
          {toast}
        </div>
      )}

      </div>
      {/* /Ana container */}

      </div>
      {/* /scroll wrapper */}

      {/* ═══ STİCKY ALT BUTONLAR — alt boşluk daha cömert ═══ */}
      <div className="flex-shrink-0 border-t border-white/[0.06]"
           style={{ background: 'linear-gradient(180deg, rgba(4,6,12,0) 0%, rgba(4,6,12,0.95) 30%, #04060c 100%)' }}>
       <div className="max-w-2xl mx-auto px-4 pt-4 pb-8 space-y-2.5">
        <button
          onClick={() => { onAddToRoute?.(place); onBack?.() }}
          className="group relative w-full h-[58px] rounded-full text-white font-semibold flex items-center justify-center gap-2 active:scale-[0.98] hover:scale-[1.01] transition overflow-hidden"
          style={{
            background: 'linear-gradient(90deg, #4f46e5 0%, #a855f7 50%, #ec4899 100%)',
            boxShadow: '0 18px 44px -10px rgba(168,85,247,0.65), 0 0 60px -10px rgba(236,72,153,0.45), inset 0 1px 0 rgba(255,255,255,0.22)',
          }}
        >
          <span className="absolute inset-y-0 -left-1/3 w-1/3 pointer-events-none animate-shine" style={{
            background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.40) 50%, transparent 100%)',
            transform: 'skewX(-20deg)',
          }} />
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2v20M2 12h20" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <span className="text-[15px] tracking-wide">Rota'na Ekle</span>
        </button>
        {(place.lat != null && place.lng != null) && (
          <button
            onClick={() => openMap(place.lat, place.lng, place.name)}
            className="w-full py-3.5 rounded-full text-purple-200 font-semibold text-[13.5px] border-[1.5px] border-purple-400/40 bg-white/[0.03] hover:bg-purple-500/[0.10] active:scale-95 transition flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4 text-purple-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            Google Maps'te Göster
          </button>
        )}
        </div>
      </div>
    </div>,
    document.body
  )
}

/* ----------------- BADGE ----------------- */
function Badge({ icon, iconColor, value, label }) {
  return (
    <div
      className="rounded-2xl border flex items-center gap-2.5 px-3 py-2.5"
      style={{
        background: 'rgba(255,255,255,0.04)',
        borderColor: 'rgba(255,255,255,0.10)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        boxShadow: '0 4px 16px -6px rgba(0,0,0,0.50), inset 0 1px 0 rgba(255,255,255,0.06)',
      }}
    >
      <div
        className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{
          background: 'rgba(255,255,255,0.06)',
          border: '1px solid rgba(255,255,255,0.10)',
          color: iconColor,
        }}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-white font-bold text-[14px] leading-tight truncate">{value}</div>
        <div className="text-white/55 text-[10.5px] leading-tight mt-0.5 truncate">{label}</div>
      </div>
    </div>
  )
}
