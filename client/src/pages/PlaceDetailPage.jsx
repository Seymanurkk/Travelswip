import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { useApp } from '../context/AppContext'
import { buildGoogleMapsPlaceUrl, getCategoryMeta } from '../lib/api'

function formatEventDate(iso) {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function PlaceDetailPage({ place, cityName, onBack, onAddToRoute }) {
  const { favPlaces, favEvents, attendingEvents, toggleCollection, addToLikedPool, recordHistory } = useApp()
  const [shareToast, setShareToast] = useState('')
  const [activePhotoIdx, setActivePhotoIdx] = useState(0)

  const isEvent = place?.type === 'event' || !!place?.startsAt
  const isFav = useMemo(() => {
    const list = isEvent ? favEvents : favPlaces
    return list.some(id => String(id) === String(place?.id))
  }, [isEvent, favEvents, favPlaces, place?.id])

  const isAttending = useMemo(
    () => isEvent && attendingEvents.some(id => String(id) === String(place?.id)),
    [isEvent, attendingEvents, place?.id]
  )

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onBack?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onBack])

  useEffect(() => {
    if (!place?.id) return
    setActivePhotoIdx(0)
    recordHistory({
      id: place.id,
      type: isEvent ? 'event' : 'place',
      name: place.name,
      cityId: place.cityId,
      cityName: cityName || place.cityName || '',
      image: place.image || '',
      category: place.category || '',
    })
  }, [place?.id, isEvent, cityName, recordHistory])

  if (!place) return null

  const photos = Array.isArray(place.photos) && place.photos.length > 0
    ? place.photos
    : [place.image, place.secondaryImage, place.atmosphereImage].filter(Boolean)

  const activePhoto = photos[activePhotoIdx] || place.image
  const catMeta = getCategoryMeta(place.category)
  const mapsUrl = place.googleMapsUrl || buildGoogleMapsPlaceUrl(place.lat, place.lng)
  const isVerified = place.verificationStatus === 'verified'

  const handleShare = async () => {
    const text = `${place.name} (${cityName || place.cityName || ''}) — TravelSwipe`
    try {
      if (navigator.share) await navigator.share({ title: text, url: mapsUrl || window.location.href })
      else {
        await navigator.clipboard.writeText(`${text} ${mapsUrl || window.location.href}`)
        setShareToast('Paylaşım bağlantısı kopyalandı')
        setTimeout(() => setShareToast(''), 2000)
      }
    } catch {}
  }

  return createPortal(
    <div className="fixed inset-0 z-[6000] bg-[#060510] text-white flex flex-col animate-fade-in">
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
        <div className="max-w-2xl mx-auto pb-36">
          {/* HERO PHOTO */}
          <div className="relative h-[320px] sm:h-[360px] rounded-b-[28px] overflow-hidden bg-[#130f26]">
            {activePhoto ? (
              <img
                src={activePhoto}
                alt={place.name}
                className="w-full h-full object-cover"
                onError={(e) => { e.target.style.display = 'none' }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white/40 text-[13px]">
                Doğrulanmış görsel henüz eklenmedi
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#060510] via-black/30 to-black/45" />

            {/* Top bar */}
            <div className="absolute top-0 left-0 right-0 px-4 pt-4 flex items-center justify-between z-10">
              <button
                onClick={onBack}
                className="w-10 h-10 rounded-full bg-black/50 backdrop-blur-md border border-white/15 flex items-center justify-center text-white"
                aria-label="Kapat"
              >
                ←
              </button>

              <div className="flex items-center gap-2">
                {shareToast && (
                  <span className="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-bold">
                    {shareToast}
                  </span>
                )}
                <button
                  onClick={handleShare}
                  className="px-3 h-10 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[12px] font-semibold"
                >
                  Paylaş
                </button>
                <button
                  onClick={() => toggleCollection(isEvent ? 'event' : 'place', place.id)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center border transition ${
                    isFav
                      ? 'bg-pink-500 border-pink-300 text-white'
                      : 'bg-black/50 border-white/15 text-white'
                  }`}
                  aria-label="Favori"
                >
                  {isFav ? '♥' : '♡'}
                </button>
              </div>
            </div>

            {/* Title overlay */}
            <div className="absolute bottom-4 left-5 right-5 z-10">
              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-600/80">
                  {catMeta.emoji} {catMeta.label}
                </span>
                <span className="text-[12px] font-semibold text-pink-300">
                  📍 {cityName || place.cityName}{place.district ? ` · ${place.district}` : ''}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">{place.name}</h1>
              {isEvent && place.startsAt && (
                <p className="text-[13px] text-amber-200 font-semibold mt-1">
                  🗓️ {formatEventDate(place.startsAt)}
                </p>
              )}
            </div>
          </div>

          {/* Fotoğraf Galerisi Seçici */}
          {photos.length > 1 && (
            <div className="px-5 pt-3 flex gap-2 overflow-x-auto no-scrollbar">
              {photos.map((url, idx) => (
                <button
                  key={idx}
                  onClick={() => setActivePhotoIdx(idx)}
                  className={`w-16 h-12 rounded-xl overflow-hidden border-2 flex-shrink-0 transition ${
                    idx === activePhotoIdx ? 'border-purple-400' : 'border-white/10 opacity-65'
                  }`}
                >
                  <img src={url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* DETAY KARTLARI */}
          <div className="px-5 pt-5 space-y-5">
            {/* Özet Metrikler */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <InfoChip label="Puan" value={place.rating ? `★ ${place.rating}` : 'Belirtilmedi'} />
              <InfoChip label="Önerilen Süre" value={place.duration ? `${place.duration} dk` : 'Belirtilmedi'} />
              <InfoChip label="Açık Saatler" value={place.openHours || (place.openTime ? `${place.openTime}–${place.closeTime}` : 'Belirtilmedi')} />
              <InfoChip label="En İyi Zaman" value={place.bestTime || 'Belirtilmedi'} />
            </div>

            {/* Açıklama */}
            {place.description && (
              <Section title="Genel Bakış">
                <p className="text-[14px] text-white/80 leading-relaxed">{place.description}</p>
              </Section>
            )}

            {/* Neden Ziyaret Edilmeli */}
            {Array.isArray(place.whyVisit) && place.whyVisit.length > 0 && (
              <Section title="Neden Ziyaret Etmelisin?">
                <ul className="space-y-2">
                  {place.whyVisit.map((reason, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-[13.5px] text-white/85">
                      <span className="text-purple-400 font-bold mt-0.5">✦</span>
                      <span>{reason}</span>
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {/* Tarihçe / Hikaye */}
            {place.story && (
              <Section title="Tarihçe & Hikâye">
                <p className="text-[13.5px] text-white/80 leading-relaxed">{place.story}</p>
              </Section>
            )}

            {/* Ziyaret İpucu */}
            {place.visitTip && (
              <Section title="Ziyaret İpucu">
                <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/25 text-[13px] text-amber-100 leading-relaxed">
                  💡 {place.visitTip}
                </div>
              </Section>
            )}

            {/* Maliyet & Bilet Bilgileri */}
            <Section title="Maliyet & Bilet Bilgisi">
              {isEvent ? (
                <div className="space-y-2 text-[13px]">
                  <div className="flex justify-between">
                    <span className="text-white/60">Ücret</span>
                    <span className="font-bold text-emerald-300">
                      {place.price?.isFree ? 'Ücretsiz' : (place.price?.label || `${place.price?.from || 0} TL`)}
                    </span>
                  </div>
                  {place.organizer && (
                    <div className="flex justify-between">
                      <span className="text-white/60">Organizatör</span>
                      <span className="font-semibold">{place.organizer}</span>
                    </div>
                  )}
                  {place.ticketUrl && (
                    <a
                      href={place.ticketUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-block mt-2 px-4 py-2 rounded-xl bg-purple-600 text-white font-bold text-[12.5px]"
                    >
                      Bilet / Rezervasyon Sayfası ↗
                    </a>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <div className="text-[11px] text-white/55">Öğrenci</div>
                    <div className="text-[13px] font-bold mt-0.5">{place.price?.student || 'Belirtilmedi'}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <div className="text-[11px] text-white/55">Yetişkin</div>
                    <div className="text-[13px] font-bold mt-0.5">{place.price?.adult || 'Belirtilmedi'}</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10">
                    <div className="text-[11px] text-white/55">Turist</div>
                    <div className="text-[13px] font-bold mt-0.5">{place.price?.tourist || 'Belirtilmedi'}</div>
                  </div>
                </div>
              )}
              {(place.ticketInfo || place.museumCardValid) && (
                <p className="text-[12px] text-emerald-300 mt-2.5 font-medium">
                  💳 {place.ticketInfo || 'Müzekart geçerlidir'}
                </p>
              )}
            </Section>

            {/* Konum & Adres */}
            <Section title="Konum & Adres">
              <div className="space-y-1.5 text-[13px] text-white/80">
                <p>{place.venueAddress || place.address || 'Açık adres belirtilmedi'}</p>
                {place.lat != null && place.lng != null && (
                  <p className="text-[11.5px] text-white/45 font-mono">
                    Koordinat: {Number(place.lat).toFixed(5)}, {Number(place.lng).toFixed(5)}
                  </p>
                )}
              </div>
            </Section>

            {/* Veri Şeffaflığı & Doğrulama Durumu */}
            <div className={`p-3.5 rounded-2xl border text-[12px] space-y-1 ${
              isVerified
                ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                : 'bg-white/[0.04] border-white/10 text-white/65'
            }`}>
              <div className="flex items-center justify-between font-semibold">
                <span>{isVerified ? '✓ Doğrulanmış Kayıt' : 'ℹ️ Doğrulama Bekleyen Kayıt'}</span>
                <span className="text-[11px] opacity-80">Kaynak: {place.source || 'mevcut_veri_seti'}</span>
              </div>
              <div className="text-[11px] opacity-80">
                {place.lastVerifiedAt
                  ? `Son doğrulama: ${new Date(place.lastVerifiedAt).toLocaleDateString('tr-TR')}`
                  : 'Saat, ücret veya bilet detaylarını ziyaret öncesi resmi kaynaklardan kontrol etmeniz önerilir.'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ALT SABİT AKSİYONLAR */}
      <div className="flex-shrink-0 border-t border-white/10 bg-[#060510]/95 backdrop-blur-md">
        <div className="max-w-2xl mx-auto px-4 py-3.5 flex flex-wrap gap-2.5">
          {isEvent ? (
            <button
              onClick={() => toggleCollection('attending', place.id)}
              className="flex-1 min-w-[160px] py-3.5 rounded-2xl font-bold text-[14px] text-white transition active:scale-95"
              style={{
                background: isAttending
                  ? 'linear-gradient(135deg, #10b981 0%, #059669 100%)'
                  : 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)',
              }}
            >
              {isAttending ? '✓ Katılacaklarım Listesinde' : '🎟️ Katılmak İstiyorum'}
            </button>
          ) : (
            <button
              onClick={() => {
                addToLikedPool(place.id)
                onAddToRoute?.(place)
                onBack?.()
              }}
              className="flex-1 min-w-[160px] py-3.5 rounded-2xl font-bold text-[14px] text-white transition active:scale-95"
              style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)' }}
            >
              + Rotama & Havuzuma Ekle
            </button>
          )}

          {mapsUrl && (
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="px-5 py-3.5 rounded-2xl font-bold text-[13.5px] bg-white/[0.08] border border-white/15 hover:bg-white/[0.14] text-white flex items-center justify-center gap-1.5 transition"
            >
              🗺️ Google Maps
            </a>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}

function InfoChip({ label, value }) {
  return (
    <div className="p-3 rounded-2xl bg-white/[0.04] border border-white/10">
      <div className="text-[10.5px] text-white/50 font-semibold">{label}</div>
      <div className="text-[13px] font-bold text-white mt-0.5 truncate">{value}</div>
    </div>
  )
}

function Section({ title, children }) {
  return (
    <div className="space-y-2">
      <h3 className="text-[15px] font-bold text-white">{title}</h3>
      {children}
    </div>
  )
}
