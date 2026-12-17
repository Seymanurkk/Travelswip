import { useState, useMemo } from 'react'
import Sidebar from '../components/Sidebar'
import RangeCalendarModal from '../components/RangeCalendarModal'

/* ============================================================
   DATE RANGE SCREEN — "Ne zaman gideceksin?"
   Şehir hero görseli + hızlı süre kartları + tarih seçici
   ============================================================ */

const IconBack = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M15 18l-6-6 6-6" />
  </svg>
)
const IconCalendar = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <rect x="3" y="4" width="18" height="18" rx="2" />
    <path d="M16 2v4M8 2v4M3 10h18" />
  </svg>
)
const IconChevronDown = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M6 9l6 6 6-6" />
  </svg>
)
const IconArrowRight = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M5 12h14M13 5l7 7-7 7" />
  </svg>
)
const IconPin = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
)
const IconBolt = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M13 2L4.5 13.5h6L9 22l9-12h-6l1-8z" />
  </svg>
)
const IconGift = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <rect x="3" y="8" width="18" height="13" rx="2" />
    <path d="M3 12h18M12 8v13M7.5 8a2.5 2.5 0 010-5C9 3 12 5 12 8c0-3 3-5 4.5-5a2.5 2.5 0 010 5" />
  </svg>
)
const IconBriefcase = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <rect x="2" y="7" width="20" height="14" rx="2" />
    <path d="M8 7V5a2 2 0 012-2h4a2 2 0 012 2v2" />
  </svg>
)
const IconPlane = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M2.5 19.5l19-7-19-7v5l13 2-13 2v5z" />
  </svg>
)
const IconCheck = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M5 13l4 4L19 7" />
  </svg>
)
const IconShield = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M12 2l8 4v6c0 5-3.5 9-8 10-4.5-1-8-5-8-10V6l8-4z" />
  </svg>
)
const IconSparkles = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M12 2l1.5 4.5L18 8l-4.5 1.5L12 14l-1.5-4.5L6 8l4.5-1.5L12 2zM5 15l.75 2.25L8 18l-2.25.75L5 21l-.75-2.25L2 18l2.25-.75L5 15zM19 14l1 3 3 1-3 1-1 3-1-3-3-1 3-1 1-3z" />
  </svg>
)
const IconClock = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <circle cx="12" cy="12" r="10" />
    <path d="M12 6v6l4 2" />
  </svg>
)
const IconHeart = (p) => (
  <svg viewBox="0 0 24 24" fill="currentColor" {...p}>
    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
  </svg>
)

const QUICK_DURATIONS = [
  { days: 1, label: '1 Gün', subtitle: 'Tek gün',     Icon: IconBolt,      iconColor: '#C084FC' },
  { days: 3, label: '3 Gün', subtitle: 'Hafta sonu',  Icon: IconGift,      iconColor: '#C084FC', popular: true },
  { days: 5, label: '5 Gün', subtitle: 'Kısa tatil',  Icon: IconBriefcase, iconColor: '#FBBF24' },
  { days: 7, label: '7 Gün', subtitle: '1 hafta',     Icon: IconPlane,     iconColor: '#C084FC' },
]

const TRUST_BADGES = [
  { Icon: IconShield,   title: '%100 Güvenli',    sub: 'Verilerin korunur' },
  { Icon: IconSparkles, title: 'Kişiselleştirilmiş', sub: 'Sana özel öneriler' },
  { Icon: IconClock,    title: 'Hızlı ve Kolay',  sub: 'Saniyeler içinde planla' },
  { Icon: IconHeart,    title: 'En İyi Deneyim',  sub: 'Unutulmaz anlar seni bekliyor' },
]

function toISODate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
function addDays(date, n) {
  const d = new Date(date)
  d.setDate(d.getDate() + n)
  return d
}
function formatTR(date) {
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'short' })
}
function formatTRLong(date) {
  // "3 Mayıs 2025, Pazartesi" formatında
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric', weekday: 'long' })
}
function diffDays(start, end) {
  const ms = new Date(`${end}T00:00:00`).getTime() - new Date(`${start}T00:00:00`).getTime()
  return Math.round(ms / (1000 * 60 * 60 * 24)) + 1
}

export default function DateRangeScreen({ city, onSelect, onBack, onNavigate }) {
  const today = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  }, [])
  const todayISO = toISODate(today)

  const [start, setStart] = useState(todayISO)
  const [end, setEnd] = useState(toISODate(addDays(today, 2))) // varsayılan 3 gün
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [activeField, setActiveField] = useState(null) // 'start' | 'end'

  const startDate = new Date(`${start}T00:00:00`)
  const endDate = new Date(`${end}T00:00:00`)
  const dayCount = useMemo(() => {
    if (!start || !end) return 0
    const n = diffDays(start, end)
    return n > 0 ? n : 0
  }, [start, end])

  const isInvalid = !start || !end || endDate < startDate

  const handleQuick = (days) => {
    setStart(todayISO)
    setEnd(toISODate(addDays(today, days - 1)))
  }
  const handleConfirm = () => {
    if (isInvalid) return
    onSelect?.({ start, end, days: dayCount })
  }

  // Şehir hero görseli — yoksa varsayılan İstanbul fallback
  const heroImage = city?.image || 'https://i.pinimg.com/736x/14/67/fe/1467fece301fe1421081486828dc6f77.jpg'
  const cityName = (city?.name || 'Şehir').toUpperCase()

  return (
    <div className="h-full flex text-white overflow-hidden relative"
         style={{ background: '#0a0615' }}>

      {/* SOL SIDEBAR */}
      <Sidebar active="discover" onNavigate={onNavigate} />

      {/* ═══ HERO — TEK KONTEYNER (overlay layout) ═══ */}
      <div className="hero flex-1 min-w-0 relative overflow-hidden" style={{ background: '#0a0615' }}>

        {/* HERO BG — sağ-üst dikdörtgen (referansla birebir) */}
        <div className="hero-bg absolute top-0 right-0" style={{
          width: '65%',
          height: '55%',
          backgroundImage: `url(${heroImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          zIndex: 0,
        }} />

        {/* HERO OVERLAY — yatay (sol form alanı koyu, sağ-üst foto parlak) */}
        <div className="hero-overlay absolute inset-0" style={{
          zIndex: 1,
          background:
            'linear-gradient(to right, ' +
            '#0a0615 0%, ' +
            '#0a0615 32%, ' +
            'rgba(10, 6, 21, 0.75) 42%, ' +
            'rgba(10, 6, 21, 0.10) 65%, ' +
            'rgba(10, 6, 21, 0.05) 100%)',
        }} />

        {/* HERO OVERLAY 2 — dikey: foto SADECE üst %30'da parlak, gerisi tam koyu */}
        <div className="hero-overlay-bottom absolute inset-0" style={{
          zIndex: 1,
          background:
            'linear-gradient(to bottom, ' +
            'transparent 0%, ' +
            'transparent 25%, ' +
            'rgba(10, 6, 21, 0.40) 35%, ' +
            'rgba(10, 6, 21, 0.85) 45%, ' +
            '#0a0615 55%)',
        }} />

        {/* CONTENT — z-index 2, full width, padding 40px (referansla aynı) */}
        <div className="content relative h-full overflow-y-auto" style={{ zIndex: 2, padding: '32px 40px' }}>

        {/* Üst bar */}
        <div className="flex-shrink-0 pb-3 flex items-start gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="w-11 h-11 rounded-2xl bg-black/40 backdrop-blur-md border border-white/10 text-white flex items-center justify-center active:scale-95 transition flex-shrink-0"
              aria-label="Geri"
            >
              <IconBack className="w-5 h-5" />
            </button>
          )}
          {/* Adım göstergesi (3/3) */}
          <div className="flex items-center gap-1 ml-auto pt-3">
            <span className="w-7 h-1.5 rounded-full bg-white/15" />
            <span className="w-7 h-1.5 rounded-full bg-white/15" />
            <span className="w-12 h-1.5 rounded-full" style={{
              background: 'linear-gradient(90deg, #A855F7 0%, #EC4899 100%)',
              boxShadow: '0 0 12px rgba(168,85,247,0.7)',
            }} />
          </div>
        </div>

        {/* Üst metin — referansla birebir (squiggly YOK, İSTANBUL başlığın altında) */}
        <div className="flex-shrink-0 pt-2">
          <h1 className="font-bold leading-[0.95] tracking-tight relative inline-block" style={{ fontSize: 'clamp(40px, 6vw, 56px)' }}>
            <span className="text-white block">
              Ne zaman
              <IconSparkles className="inline-block w-5 h-5 ml-2 text-purple-300 align-top" />
            </span>
            <span className="block" style={{
              background: 'linear-gradient(90deg, #f0abfc 0%, #d946ef 50%, #ec4899 100%)',
              WebkitBackgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
              backgroundClip: 'text',
              filter: 'drop-shadow(0 4px 24px rgba(236,72,153,0.50))',
            }}>
              gideceksin?
            </span>
          </h1>
          {/* İSTANBUL — başlığın altında (referansta öyle) */}
          <p className="inline-flex items-center gap-1.5 text-[12.5px] text-pink-400 font-bold tracking-[0.18em] mt-5">
            <IconPin className="w-3.5 h-3.5" />
            {cityName}
          </p>
          <p className="text-white/70 text-[13px] leading-relaxed mt-3 max-w-[360px]">
            Sadece bu tarihlerdeki etkinlikler<br/>ve yerler önerilecek.
          </p>
        </div>

        {/* HIZLI SEÇİM */}
        <div className="flex-shrink-0 mt-7">
          <p className="text-[10.5px] text-white/55 font-bold tracking-[0.18em] mb-3">
            HIZLI SEÇİM
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {QUICK_DURATIONS.map((q) => {
              const active = dayCount === q.days && start === todayISO
              const Icon = q.Icon
              return (
                <button
                  key={q.days}
                  onClick={() => handleQuick(q.days)}
                  className={`glow-card relative rounded-2xl p-4 text-left active:scale-[0.97] transition-all duration-300 border ${
                    active
                      ? 'is-active border-transparent scale-[1.08]'
                      : 'border-white/10 hover:bg-white/[0.07]'
                  }`}
                  style={active ? {
                    /* Spec: SEÇİLİ KART GERÇEKTEN PATLASIN */
                    background: 'linear-gradient(135deg, #a855f7 0%, #ec4899 100%)',
                    boxShadow:
                      '0 0 60px rgba(236,72,153,0.80), ' +
                      '0 0 120px rgba(168,85,247,0.60), ' +
                      'inset 0 1px 0 rgba(255,255,255,0.30)',
                  } : {
                    /* Spec: kartlar koyu, fazla parlak değil */
                    background: 'rgba(255,255,255,0.03)',
                    backdropFilter: 'blur(20px)',
                    WebkitBackdropFilter: 'blur(20px)',
                  }}
                >
                  {/* İkon */}
                  <div className="w-11 h-11 rounded-xl flex items-center justify-center mb-3"
                       style={{
                         background: active ? 'rgba(20,10,40,0.45)' : 'rgba(255,255,255,0.06)',
                         border: active ? '1px solid rgba(255,255,255,0.18)' : '1px solid rgba(255,255,255,0.08)',
                         color: active ? '#FFFFFF' : q.iconColor,
                       }}>
                    <Icon className="w-5 h-5" />
                  </div>
                  {/* Metin */}
                  <div className="text-[20px] font-bold text-white leading-none">{q.label}</div>
                  <div className="text-[12px] text-white/65 mt-1.5">{q.subtitle}</div>

                  {/* Aktifse: tik */}
                  {active && (
                    <div className="absolute top-3 right-3 w-6 h-6 rounded-full bg-purple-500 text-white flex items-center justify-center"
                         style={{ boxShadow: '0 0 14px rgba(168,85,247,0.85)' }}>
                      <IconCheck className="w-3.5 h-3.5" />
                    </div>
                  )}

                  {/* "EN POPÜLER" rozeti — sadece popular & active */}
                  {q.popular && active && (
                    <div className="absolute -bottom-3 left-1/2 -translate-x-1/2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold text-white whitespace-nowrap"
                            style={{
                              background: 'linear-gradient(135deg, #F59E0B 0%, #C084FC 100%)',
                              boxShadow: '0 4px 12px rgba(245,158,11,0.4)',
                            }}>
                        🔥 EN POPÜLER
                      </span>
                    </div>
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* YA DA TARİH SEÇ */}
        <div className="flex-shrink-0 mt-8">
          <p className="text-[10.5px] text-white/55 font-bold tracking-[0.18em] mb-3">
            YA DA TARİH SEÇ
          </p>
          <div className="space-y-2.5">
            <DateInputBox
              label="BAŞLANGIÇ"
              value={start}
              isActive={activeField === 'start'}
              displayDate={start ? formatTRLong(new Date(start)) : null}
              onClick={() => { setActiveField('start'); setCalendarOpen(true) }}
            />
            <DateInputBox
              label="BİTİŞ"
              value={end}
              isActive={activeField === 'end'}
              displayDate={end ? formatTRLong(new Date(end)) : null}
              onClick={() => { setActiveField('end'); setCalendarOpen(true) }}
            />
          </div>
        </div>

        {/* CTA — premium pill */}
        <div className="flex-shrink-0 mt-7">
          <div className="relative">
            {/* Dış halo glow (button arkasında, blur) */}
            <div className="absolute -inset-2 rounded-full pointer-events-none opacity-70" style={{
              background: 'radial-gradient(60% 80% at 50% 50%, rgba(168,85,247,0.55) 0%, rgba(236,72,153,0.35) 50%, transparent 75%)',
              filter: 'blur(20px)',
            }} />
            <button
              onClick={handleConfirm}
              disabled={isInvalid}
              className="group animate-gradient-move relative w-full h-[64px] rounded-full text-white font-semibold active:scale-[0.98] hover:scale-[1.015] transition-all duration-300 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center overflow-hidden"
              style={{
                background: 'linear-gradient(90deg, #4f46e5 0%, #a855f7 45%, #ec4899 100%)',
                boxShadow:
                  '0 22px 56px -10px rgba(168,85,247,0.70), ' +
                  '0 0 0 1px rgba(255,255,255,0.12), ' +
                  '0 0 80px -10px rgba(236,72,153,0.55), ' +
                  '0 0 60px -10px rgba(99,102,241,0.40), ' +
                  'inset 0 1px 0 rgba(255,255,255,0.28), ' +
                  'inset 0 -2px 0 rgba(0,0,0,0.25)',
              }}
            >
              {/* Üst beyaz parıltı şeridi (cam kabarcık hissi) */}
              <span className="absolute top-0 inset-x-6 h-1/2 rounded-t-full pointer-events-none opacity-50" style={{
                background: 'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, transparent 100%)',
              }} />

              {/* Animasyonlu parıltı çizgisi */}
              <span className="absolute inset-y-0 -left-1/3 w-1/3 pointer-events-none animate-shine" style={{
                background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.40) 50%, transparent 100%)',
                transform: 'skewX(-20deg)',
              }} />

              {/* Diagonal comet shine — pembe ışık çizgisi (referansta var) */}
              <span className="absolute top-1/2 right-[18%] w-[55%] h-[3px] pointer-events-none" style={{
                background: 'linear-gradient(90deg, transparent 0%, rgba(255,200,240,0.55) 60%, rgba(255,255,255,0.85) 92%, transparent 100%)',
                transform: 'translateY(-50%) rotate(-8deg)',
                filter: 'blur(0.5px)',
                boxShadow: '0 0 12px rgba(255,200,240,0.55)',
              }} />

              {/* Mini sparkle noktaları (parıltı hissi) */}
              <span className="absolute top-4 right-[26%] w-1 h-1 rounded-full bg-white pointer-events-none" style={{ boxShadow: '0 0 8px rgba(255,255,255,1), 0 0 16px rgba(255,200,240,0.85)' }} />
              <span className="absolute bottom-4 right-[40%] w-0.5 h-0.5 rounded-full bg-white/85 pointer-events-none" style={{ boxShadow: '0 0 5px rgba(255,255,255,0.95)' }} />
              <span className="absolute top-5 right-[15%] w-0.5 h-0.5 rounded-full bg-white/75 pointer-events-none" style={{ boxShadow: '0 0 4px rgba(255,255,255,0.85)' }} />

              {/* Metin: 🚀 + Devam Et (ortalı, çift ok yok — referansla birebir) */}
              <span className="relative flex items-center gap-2.5 text-[16.5px] font-semibold tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]">
                <span className="text-[18px] leading-none">🚀</span>
                Devam Et
              </span>

              {/* Sağ daire ok rozeti — küçük pembe (referansla birebir) */}
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center group-hover:translate-x-0.5 transition-transform"
                    style={{
                      background: 'linear-gradient(135deg, #ec4899 0%, #db2777 100%)',
                      border: '1px solid rgba(255,255,255,0.40)',
                      boxShadow: '0 4px 14px rgba(236,72,153,0.55), inset 0 1px 0 rgba(255,255,255,0.40)',
                    }}>
                <IconArrowRight className="w-4 h-4 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.4)]" />
              </span>
            </button>
          </div>

          {/* Güven satırı (referansla birebir) */}
          <p className="text-center text-[11.5px] text-white/55 mt-4 flex items-center justify-center gap-1.5">
            <IconShield className="w-3.5 h-3.5 text-white/55" />
            Bilgilerin güvende, sadece senin deneyimin için kullanıyoruz.
          </p>
        </div>

        {/* Trust badges — referansta yok, kaldırıldı */}
        </div>
        {/* /content */}

      </div>
      {/* /hero */}

      {/* RANGE CALENDAR MODAL */}
      <RangeCalendarModal
        open={calendarOpen}
        start={start}
        end={end}
        minDate={todayISO}
        onApply={({ start: s, end: e }) => {
          setStart(s)
          setEnd(e)
          setCalendarOpen(false)
          setActiveField(null)
        }}
        onClose={() => { setCalendarOpen(false); setActiveField(null) }}
      />
    </div>
  )
}

function DateInputBox({ label, displayDate, isActive, onClick }) {
  const empty = !displayDate
  // Spec: kartlar koyu olmalı (arka plan koyu → UI parlak değil)
  const baseStyle = {
    background: 'rgba(255,255,255,0.03)',
    backdropFilter: 'blur(20px)',
    WebkitBackdropFilter: 'blur(20px)',
    border: '1px solid rgba(255,255,255,0.08)',
  }
  const activeStyle = {
    border: '1px solid rgba(236,72,153,0.60)',
    boxShadow: '0 0 25px rgba(236,72,153,0.40), 0 0 60px rgba(168,85,247,0.20)',
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="date-input group w-full flex items-center justify-between text-left transition-all duration-300 hover:scale-[1.01]"
      style={{
        padding: '18px 20px',
        borderRadius: '16px',
        ...baseStyle,
        ...(isActive ? activeStyle : null),
      }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{
            background: 'linear-gradient(135deg, rgba(236,72,153,0.20) 0%, rgba(168,85,247,0.18) 100%)',
            border: '1px solid rgba(236,72,153,0.30)',
            color: '#f0abfc',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.10)',
          }}
        >
          <IconCalendar className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[10.5px] text-white/55 font-bold tracking-[0.18em] uppercase leading-none">{label}</p>
          <p
            className={`text-[14.5px] font-semibold mt-1 truncate ${empty ? 'text-white/40' : 'text-white'}`}
            style={empty ? undefined : { textShadow: '0 0 18px rgba(168,85,247,0.45)' }}
          >
            {empty ? 'Tarih seç' : displayDate}
          </p>
        </div>
      </div>
      <IconChevronDown className="w-4 h-4 text-white/55 flex-shrink-0 ml-2 group-hover:text-white/85 transition-colors" />
    </button>
  )
}
