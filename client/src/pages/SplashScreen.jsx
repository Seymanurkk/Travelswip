import { useEffect, useState } from 'react'

/* ============================================================
   SPLASH — "Keşfet. Planla. Yaşa."
   Şehir seç + "Keşfetmeye Başla" + "Giriş Yap"
   ============================================================ */

const HERO_IMAGE = 'https://i.pinimg.com/736x/15/3a/5d/153a5d8bb7e3b55519d06ecf13cb4968.jpg'

export default function SplashScreen({ onStart, onSignIn }) {
  const [cities, setCities] = useState([])
  const [selectedCity, setSelectedCity] = useState(null)
  const [pickerOpen, setPickerOpen] = useState(false)

  useEffect(() => {
    fetch('/api/places/cities')
      .then(r => r.ok ? r.json() : [])
      .then(list => {
        const real = (Array.isArray(list) ? list : []).filter(c => !c.isTour)
        setCities(real)
        // Varsayılan: yer sayısı en fazla olan
        if (real.length > 0) {
          const top = [...real].sort((a, b) => (b.placeCount || 0) - (a.placeCount || 0))[0]
          setSelectedCity(top)
        }
      })
      .catch(() => {})
  }, [])

  const handleStart = () => {
    onStart?.(selectedCity)
  }
  return (
    <div className="h-full relative overflow-hidden bg-[#0b1020]">
      {/* Hero görsel */}
      <div className="absolute inset-0">
        <img
          src={HERO_IMAGE}
          alt="Kapadokya"
          className="w-full h-full object-cover animate-ken-burns"
          onError={(e) => { e.target.style.display = 'none' }}
        />
        {/* Karartma & alt mor ambient */}
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(180deg, rgba(11,16,32,0.25) 0%, rgba(11,16,32,0.15) 30%, rgba(11,16,32,0.55) 60%, rgba(11,16,32,0.92) 100%)'
        }} />
        <div className="absolute inset-x-0 bottom-0 h-1/2 pointer-events-none" style={{
          background: 'radial-gradient(80% 60% at 50% 100%, rgba(168,85,247,0.18) 0%, transparent 70%)'
        }} />
      </div>

      {/* İçerik */}
      <div className="relative h-full flex flex-col px-6">
        {/* Logo bloğu — ortaya yakın */}
        <div className="flex-1 flex flex-col items-center justify-center pt-8">
          <div className="text-center">
            <h1 className="font-bold leading-[0.92] tracking-tight" style={{ fontSize: 'clamp(56px, 14vw, 96px)' }}>
              <span className="text-white" style={{ textShadow: '0 4px 32px rgba(0,0,0,0.5)' }}>travel</span>
            </h1>
            <h1 className="font-bold leading-[0.92] tracking-tight -mt-1" style={{ fontSize: 'clamp(56px, 14vw, 96px)' }}>
              <span style={{
                background: 'linear-gradient(135deg, #C084FC 0%, #A855F7 50%, #7C3AED 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
                filter: 'drop-shadow(0 4px 24px rgba(168,85,247,0.45))',
              }}>
                sw<span style={{ position: 'relative' }}>
                  i
                  {/* i'nin noktası — mor parıltı */}
                  <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full"
                        style={{ background: '#A855F7', boxShadow: '0 0 12px rgba(168,85,247,0.9), 0 0 24px rgba(168,85,247,0.6)' }} />
                </span>pe
              </span>
            </h1>
          </div>

          {/* Tagline */}
          <p className="text-white/80 text-center mt-8 text-[15px] leading-relaxed max-w-[260px]"
             style={{ textShadow: '0 2px 12px rgba(0,0,0,0.6)' }}>
            Şehri keşfet.<br/>Planla. Yaşa.
          </p>
        </div>

        {/* Alt — şehir seçici + butonlar */}
        <div className="flex-shrink-0 pb-10 flex flex-col items-center gap-3">
          {/* Şehir seçici */}
          <button
            onClick={() => setPickerOpen(true)}
            className="w-full max-w-[340px] py-3 px-4 rounded-2xl bg-white/[0.08] backdrop-blur-md border border-white/15 text-white flex items-center gap-2 active:scale-95 transition"
          >
            <svg className="w-4 h-4 text-purple-300 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span className="flex-1 text-left text-[14px] font-semibold">
              {selectedCity?.name || 'Şehir seç'}
            </span>
            <svg className="w-4 h-4 text-white/55" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          <button
            onClick={handleStart}
            disabled={!selectedCity}
            className="w-full max-w-[340px] py-4 rounded-2xl text-white font-semibold text-[15px] active:scale-[0.97] hover:scale-[1.02] transition disabled:opacity-50 disabled:cursor-not-allowed"
            style={{
              background: 'linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)',
              boxShadow: '0 16px 40px -8px rgba(168,85,247,0.55), 0 0 0 1px rgba(255,255,255,0.06), inset 0 1px 0 rgba(255,255,255,0.18)',
            }}
          >
            Keşfetmeye Başla
          </button>
          <button
            onClick={onSignIn}
            className="text-white/80 hover:text-white text-[13px] font-medium py-1 active:scale-95 transition"
          >
            Giriş Yap
          </button>
        </div>
      </div>

      {/* Şehir picker modal */}
      {pickerOpen && (
        <div className="fixed inset-0 z-[5000] flex items-end bg-black/65 backdrop-blur-sm animate-fade-in"
             onClick={() => setPickerOpen(false)}>
          <div
            className="w-full bg-[#0f1729] border-t border-white/10 rounded-t-3xl p-4 max-h-[72vh] overflow-y-auto animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-3" />
            <h3 className="text-white font-bold text-[16px] mb-3 px-1">Şehir seç</h3>
            <div className="grid grid-cols-2 gap-2">
              {cities.slice(0, 60).map(c => (
                <button
                  key={c.id}
                  onClick={() => { setSelectedCity(c); setPickerOpen(false) }}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition ${
                    selectedCity?.id === c.id
                      ? 'bg-purple-500/20 border-purple-400/50 text-purple-100'
                      : 'bg-white/[0.04] border-white/10 text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <span className="text-[14px] font-semibold flex-1 truncate">{c.name}</span>
                  {c.placeCount > 0 && (
                    <span className="text-[10px] text-white/45">{c.placeCount}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
