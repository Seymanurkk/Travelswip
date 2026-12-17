import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { buildPlaceMapsUrl, buildSingleDirectionUrl, openInGoogleMaps } from '../lib/maps'
import { isPlaceSaved, toggleSavedPlace, pushRecentPlace } from '../lib/storage'

const TR_DAYS = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt']
const TR_MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']

const BEST_TIME_LABELS = {
  morning: 'Sabah saatleri',
  afternoon: 'Öğleden sonra',
  evening: 'Akşam / Gün batımı',
  night: 'Gece',
  anytime: 'Günün her saati',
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
  return `${d.getDate()} ${TR_MONTHS[d.getMonth()]} ${TR_DAYS[d.getDay()]} · ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

export default function PlaceDetailPage({ place, cityName, onBack, onAddToRoute }) {
  const [saved, setSaved] = useState(() => (place?.id ? isPlaceSaved(place.id) : false))
  const [activeImg, setActiveImg] = useState(place?.image || '')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (place?.id) {
      setSaved(isPlaceSaved(place.id))
      setActiveImg(place.image || place.secondaryImage || '')
      if (!place.startsAt) pushRecentPlace(place)
    }
  }, [place])

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onBack?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBack])

  const isEvent = place?.type === 'event' || Boolean(place?.startsAt)
  const eventStart = isEvent ? formatEventDate(place.startsAt) : null
  const eventEnd = isEvent ? formatEventDate(place.endsAt) : null
  const mapsUrl = buildPlaceMapsUrl(place)

  const gallery = useMemo(() => {
    if (!place) return []
    return [place.image, place.secondaryImage, place.atmosphereImage].filter(Boolean)
  }, [place])

  const handleToggleFav = () => {
    if (!place?.id) return
    toggleSavedPlace(place)
    setSaved(isPlaceSaved(place.id))
  }

  const handleShare = async () => {
    const url = mapsUrl || window.location.href
    const text = `${place.name} (${cityName || place.cityName || 'Türkiye'})`
    if (navigator.share) {
      try { await navigator.share({ title: text, text: place.description || text, url }) } catch {}
    } else {
      try {
        await navigator.clipboard.writeText(`${text} — ${url}`)
        setCopied(true)
        setTimeout(() => setCopied(false), 1800)
      } catch {}
    }
  }

  if (!place) return null

  const displayCity = cityName || place.cityName || ''
  const isVerified = place.verificationStatus === 'verified'

  return createPortal(
    <div className="fixed inset-0 z-[6000] bg-[#04060c] text-white flex flex-col animate-fade-in" style={{ height: '100vh' }}>
      <div className="scrollbar-premium flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-2xl mx-auto pb-32">
          {/* HERO */}
          <div
            className="relative h-[340px] rounded-b-[32px] overflow-hidden flex-shrink-0 mx-3 mt-3 bg-white/[0.04]"
            style={{ boxShadow: '0 24px 60px -16px rgba(0,0,0,0.7), 0 0 80px -20px rgba(168,85,247,0.30)' }}
          >
            {activeImg ? (
              <img
                src={activeImg}
                alt={place.name}
                className="absolute inset-0 w-full h-full object-cover"
                onError={(e) => { e.target.style.display = 'none' }}
              />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-white/40 text-xs">
                <span className="text-3xl mb-1">📷</span>
                Görsel henüz eklenmemiş
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/45 pointer-events-none" />

            {/* Top bar */}
            <div className="absolute top-0 left-0 right-0 px-5 pt-5 flex items-center justify-between z-10">
              <button
                onClick={onBack}
                aria-label="Geri"
                className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-white flex items-center justify-center active:scale-95 transition"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleShare}
                  aria-label="Paylaş"
                  className="w-11 h-11 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-white flex items-center justify-center active:scale-95 transition"
                >
                  <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 16V4m0 0l-4 4m4-4l4 4M4 14v4a2 2 0 002 2h12a2 2 0 002-2v-4" />
                  </svg>
                </button>
                <button
                  onClick={handleToggleFav}
                  aria-label="Favorilere ekle"
                  className="w-11 h-11 rounded-full text-white flex items-center justify-center active:scale-95 transition border"
                  style={saved ? {
                    background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
                    borderColor: 'rgba(236,72,153,0.6)',
                    boxShadow: '0 6px 18px -2px rgba(236,72,153,0.55)',
                  } : {
                    background: 'rgba(0,0,0,0.5)',
                    borderColor: 'rgba(255,255,255,0.18)',
                  }}
                >
                  <svg className="w-[18px] h-[18px]" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Title overlay */}
            <div className="absolute bottom-0 left-0 right-0 px-6 pb-5 z-10">
              <div className="flex items-center gap-2 flex-wrap mb-1.5">
                {displayCity && (
                  <span className="text-[11px] font-bold tracking-[0.16em] uppercase text-pink-400">
                    📍 {displayCity}{place.district ? ` · ${place.district}` : ''}
                  </span>
                )}
                <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                  isVerified
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                    : 'bg-amber-500/20 border-amber-400/40 text-amber-200'
                }`}>
                  {isVerified ? '✓ Doğrulanmış Kayıt' : '⏳ Doğrulama Bekliyor'}
                </span>
              </div>
              <h1 className="font-bold text-white tracking-tight leading-[1.08] text-[30px] sm:text-[36px]">
                {place.name}
              </h1>
              {copied && <p className="text-emerald-300 text-xs mt-1">Bağlantı kopyalandı ✓</p>}
            </div>
          </div>

          {/* Galeri küçük görselleri */}
          {gallery.length > 1 && (
            <div className="flex gap-2 px-4 pt-3 overflow-x-auto scrollbar-none">
              {gallery.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setActiveImg(img)}
                  className={`w-20 h-14 rounded-xl overflow-hidden flex-shrink-0 border-2 transition ${
                    activeImg === img ? 'border-purple-400' : 'border-white/10 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img} alt="" loading="lazy" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Temel Bilgi Kartları */}
          <div className="px-4 pt-5 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {place.duration && (
              <Badge icon="⏱️" value={`${place.duration} dk`} label="Önerilen Süre" />
            )}
            {!isEvent && (place.openTime || place.closeTime) && (
              <Badge icon="🕒" value={`${place.openTime || '09:00'}–${place.closeTime || '18:00'}`} label="Açık Saatler" />
            )}
            {isEvent && eventStart && (
              <Badge icon="📅" value={eventStart} label={eventEnd ? `Bitiş: ${eventEnd}` : 'Tarih'} />
            )}
            {place.bestTime && (
              <Badge icon="🌅" value={BEST_TIME_LABELS[place.bestTime] || place.bestTime} label="En İyi Zaman" />
            )}
            {place.rating != null && (
              <Badge icon="⭐" value={String(place.rating)} label={place.museumCardValid ? 'Müzekart Geçerli' : (place.category || 'Puan')} />
            )}
          </div>

          {/* İçerik */}
          <div className="px-4 pt-6 space-y-6">
            {/* Açıklama */}
            {place.description && (
              <p className="text-white/85 text-[14px] leading-relaxed">{place.description}</p>
            )}

            {/* Maliyet / Bilet Bilgisi */}
            {place.price && (
              <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10">
                <h3 className="text-white font-bold text-[15px] mb-2.5 flex items-center gap-2">
                  <span>💰</span> Ortalama Ziyaret Maliyeti
                </h3>
                {isEvent ? (
                  <div className="flex items-center justify-between">
                    <span className="text-white/75 text-sm">
                      {place.price.isFree ? 'Ücretsiz Etkinlik' : `${place.price.from} ${place.price.currency || 'TL'}'den başlayan fiyatlar`}
                    </span>
                    {place.ticketUrl ? (
                      <a
                        href={place.ticketUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-purple-500 text-white text-xs font-semibold"
                      >
                        Bilet / Rezervasyon →
                      </a>
                    ) : (
                      <span className="text-[11px] text-white/45">Bilet bağlantısı henüz eklenmedi</span>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <div className="bg-white/[0.04] rounded-xl p-2.5 text-center">
                      <p className="text-[10px] text-white/45">🎓 Öğrenci</p>
                      <p className="text-xs font-semibold text-emerald-300 mt-0.5">{place.price.student || 'Belirtilmemiş'}</p>
                    </div>
                    <div className="bg-white/[0.04] rounded-xl p-2.5 text-center">
                      <p className="text-[10px] text-white/45">🧑 Tam</p>
                      <p className="text-xs font-semibold text-purple-200 mt-0.5">{place.price.adult || 'Belirtilmemiş'}</p>
                    </div>
                    <div className="bg-white/[0.04] rounded-xl p-2.5 text-center">
                      <p className="text-[10px] text-white/45">✈️ Turist</p>
                      <p className="text-xs font-semibold text-pink-200 mt-0.5">{place.price.tourist || 'Belirtilmemiş'}</p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Neden Gitmelisin? */}
            {Array.isArray(place.whyVisit) && place.whyVisit.length > 0 && (
              <div>
                <h3 className="text-white font-bold text-[16px] mb-3 flex items-center gap-2">
                  <span>💜</span> Neden Ziyaret Etmelisin?
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {place.whyVisit.slice(0, 3).map((reason, i) => (
                    <div
                      key={i}
                      className="rounded-2xl p-3.5 border bg-white/[0.04] border-white/10"
                    >
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold mb-2"
                        style={{ background: REASON_COLORS[i % 3].bg }}
                      >
                        {i + 1}
                      </div>
                      <p className="text-white/80 text-[12px] leading-snug">{reason}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tarihçe / Hikaye */}
            {place.story && (
              <div>
                <h3 className="text-white font-bold text-[16px] mb-2 flex items-center gap-2">
                  <span>📜</span> Tarihçe ve Hikâye
                </h3>
                <div className="rounded-2xl p-4 bg-white/[0.04] border border-white/10 text-white/80 text-[13px] leading-relaxed">
                  {place.story}
                </div>
              </div>
            )}

            {/* Ziyaret İpucu */}
            {place.visitTip && (
              <div className="rounded-2xl p-4 bg-amber-500/10 border border-amber-400/25">
                <h3 className="text-amber-200 font-bold text-[14px] mb-1 flex items-center gap-1.5">
                  <span>💡</span> Ziyaret İpucu
                </h3>
                <p className="text-amber-100/85 text-[12.5px] leading-relaxed">{place.visitTip}</p>
              </div>
            )}

            {/* Adres, Kaynak & Doğrulama Durumu */}
            <div className="rounded-2xl p-4 bg-white/[0.03] border border-white/10 space-y-2 text-[12px]">
              <div className="flex items-start gap-2">
                <span className="text-white/50">📍 Adres:</span>
                <span className="text-white/85 flex-1">{place.address || place.venueAddress || 'Açık adres henüz eklenmemiş'}</span>
              </div>
              {typeof place.lat === 'number' && typeof place.lng === 'number' && (
                <div className="flex items-center gap-2">
                  <span className="text-white/50">🧭 Koordinat:</span>
                  <span className="text-white/75 tabular-nums">{place.lat.toFixed(4)}, {place.lng.toFixed(4)}</span>
                </div>
              )}
              <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-white/[0.06] text-[11px] text-white/50">
                <span>Kaynak: {place.source || 'Doğrulanması gerekiyor'}</span>
                <span>·</span>
                <span>
                  Son doğrulama: {place.verifiedAt ? new Date(place.verifiedAt).toLocaleDateString('tr-TR') : 'Henüz doğrulanmadı'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky alt aksiyonlar */}
      <div
        className="flex-shrink-0 border-t border-white/[0.06]"
        style={{ background: 'linear-gradient(180deg, rgba(4,6,12,0) 0%, rgba(4,6,12,0.96) 30%, #04060c 100%)' }}
      >
        <div className="max-w-2xl mx-auto px-4 pt-3 pb-6 flex gap-2.5">
          {onAddToRoute && (
            <button
              onClick={() => { onAddToRoute(place); onBack?.() }}
              className="flex-1 h-[52px] rounded-2xl text-white font-semibold text-[14px] flex items-center justify-center gap-2 active:scale-[0.98] transition"
              style={{
                background: 'linear-gradient(90deg, #4f46e5 0%, #a855f7 50%, #ec4899 100%)',
                boxShadow: '0 14px 36px -10px rgba(168,85,247,0.6)',
              }}
            >
              + Rotama Ekle
            </button>
          )}
          {!onAddToRoute && (
            <button
              onClick={handleToggleFav}
              className="flex-1 h-[52px] rounded-2xl text-white font-semibold text-[14px] flex items-center justify-center gap-2 active:scale-[0.98] transition"
              style={{
                background: saved
                  ? 'linear-gradient(90deg, #db2777 0%, #ec4899 100%)'
                  : 'linear-gradient(90deg, #4f46e5 0%, #a855f7 100%)',
              }}
            >
              {saved ? '♥ Gezi Havuzunda Kayıtlı' : '♡ Gezi Havuzuma Ekle'}
            </button>
          )}
          {place.lat != null && place.lng != null && (
            <button
              onClick={() => openInGoogleMaps(buildSingleDirectionUrl(place.lat, place.lng, 'walking'))}
              className="px-5 h-[52px] rounded-2xl text-purple-200 font-semibold text-[13px] border border-purple-400/40 bg-purple-500/10 hover:bg-purple-500/20 active:scale-95 transition flex items-center justify-center gap-1.5"
            >
              🗺️ Google Maps
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}

function Badge({ icon, value, label }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.04] flex items-center gap-2.5 px-3 py-2.5">
      <span className="text-lg">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="text-white font-bold text-[12.5px] leading-tight truncate">{value}</div>
        <div className="text-white/50 text-[10px] leading-tight mt-0.5 truncate">{label}</div>
      </div>
    </div>
  )
}
