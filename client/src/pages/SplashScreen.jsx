import { useEffect, useMemo, useState } from 'react'

const HERO_IMAGE = '/istanbul/hero.jpg'

export default function SplashScreen({ onStart, onSignIn }) {
  const [cities, setCities] = useState([])
  const [selectedCity, setSelectedCity] = useState(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [cityQuery, setCityQuery] = useState('')

  useEffect(() => {
    fetch('/api/places/cities')
      .then(r => r.ok ? r.json() : [])
      .then(list => {
        const real = (Array.isArray(list) ? list : []).filter(c => !c.isTour)
        setCities(real)
        if (real.length > 0) {
          const top = [...real].sort((a, b) => (b.placeCount || 0) - (a.placeCount || 0))[0]
          setSelectedCity(top)
        }
      })
      .catch(() => {})
  }, [])

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLocaleLowerCase('tr')
    const base = [...cities].sort((a, b) => (b.placeCount || 0) - (a.placeCount || 0) || a.name.localeCompare(b.name, 'tr'))
    if (!q) return base
    return base.filter(c => c.name.toLocaleLowerCase('tr').includes(q))
  }, [cities, cityQuery])

  return (
    <div className="h-full relative overflow-hidden bg-[#0b1020]">
      <div className="absolute inset-0">
        <img
          src={HERO_IMAGE}
          alt="Türkiye"
          className="w-full h-full object-cover animate-ken-burns"
          onError={(e) => { e.target.style.display = 'none' }}
        />
        <div className="absolute inset-0" style={{
          background: 'linear-gradient(180deg, rgba(11,16,32,0.30) 0%, rgba(11,16,32,0.20) 30%, rgba(11,16,32,0.65) 62%, rgba(11,16,32,0.95) 100%)'
        }} />
      </div>

      <div className="relative h-full flex flex-col px-6">
        <div className="flex-1 flex flex-col items-center justify-center pt-8">
          <div className="text-center">
            <h1 className="font-bold leading-[0.92] tracking-tight" style={{ fontSize: 'clamp(52px, 13vw, 92px)' }}>
              <span className="text-white" style={{ textShadow: '0 4px 32px rgba(0,0,0,0.5)' }}>travel</span>
            </h1>
            <h1 className="font-bold leading-[0.92] tracking-tight -mt-1" style={{ fontSize: 'clamp(52px, 13vw, 92px)' }}>
              <span style={{
                background: 'linear-gradient(135deg, #C084FC 0%, #A855F7 50%, #EC4899 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                backgroundClip: 'text',
              }}>
                swipe
              </span>
            </h1>
          </div>

          <p className="text-white/85 text-center mt-6 text-[15px] leading-relaxed max-w-[290px]">
            81 ili keşfet, sağa kaydırarak rotanı oluştur ve Google Maps ile gez.
          </p>
        </div>

        <div className="flex-shrink-0 pb-10 flex flex-col items-center gap-3">
          <button
            onClick={() => setPickerOpen(true)}
            className="w-full max-w-[340px] py-3 px-4 rounded-2xl bg-white/[0.08] backdrop-blur-md border border-white/15 text-white flex items-center gap-2 active:scale-95 transition"
          >
            <span className="text-purple-300">📍</span>
            <span className="flex-1 text-left text-[14px] font-semibold">
              {selectedCity?.name || 'Şehir seç'}
            </span>
            {selectedCity?.placeCount > 0 && (
              <span className="text-[11px] text-purple-200 bg-purple-500/20 px-2 py-0.5 rounded-full">
                {selectedCity.placeCount} yer
              </span>
            )}
            <span className="text-white/55 text-xs">▾</span>
          </button>

          <button
            onClick={() => onStart?.(selectedCity)}
            disabled={!selectedCity}
            className="w-full max-w-[340px] py-4 rounded-2xl text-white font-semibold text-[15px] active:scale-[0.97] hover:scale-[1.01] transition disabled:opacity-50"
            style={{
              background: 'linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)',
              boxShadow: '0 16px 40px -8px rgba(168,85,247,0.55)',
            }}
          >
            Keşfetmeye Başla
          </button>
          <button
            onClick={onSignIn}
            className="text-white/80 hover:text-white text-[13px] font-medium py-1 active:scale-95 transition"
          >
            Ana Sayfaya Geç →
          </button>
        </div>
      </div>

      {pickerOpen && (
        <div
          className="fixed inset-0 z-[5000] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm animate-fade-in"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg bg-[#0f1729] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-3xl p-4 max-h-[78vh] flex flex-col animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-white/15 mx-auto mb-3 sm:hidden" />
            <div className="flex items-center justify-between mb-3 px-1">
              <h3 className="text-white font-bold text-[16px]">81 İl İçinden Şehir Seç</h3>
              <span className="text-xs text-white/45">{filteredCities.length} şehir</span>
            </div>
            <input
              type="text"
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
              placeholder="Şehir ara (örn. Trabzon, Van, Ankara)..."
              className="w-full mb-3 px-3.5 py-2.5 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder-white/40 outline-none focus:border-purple-400"
            />
            <div className="grid grid-cols-2 gap-2 overflow-y-auto pr-1">
              {filteredCities.map(c => (
                <button
                  key={c.id}
                  onClick={() => { setSelectedCity(c); setPickerOpen(false) }}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition ${
                    selectedCity?.id === c.id
                      ? 'bg-purple-500/20 border-purple-400/50 text-purple-100'
                      : 'bg-white/[0.04] border-white/10 text-white hover:bg-white/[0.08]'
                  }`}
                >
                  <span className="text-[13.5px] font-semibold flex-1 truncate">{c.name}</span>
                  <span className={`text-[10px] ${c.placeCount > 0 ? 'text-emerald-300' : 'text-white/35'}`}>
                    {c.placeCount > 0 ? `${c.placeCount} yer` : 'Yakında'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
