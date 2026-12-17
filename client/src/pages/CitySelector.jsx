import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'
import Sidebar from '../components/Sidebar'

const REGIONS = [
  'Tümü',
  'Marmara',
  'Ege',
  'Akdeniz',
  'İç Anadolu',
  'Karadeniz',
  'Doğu Anadolu',
  'Güneydoğu Anadolu',
  'Bölge Turu',
]

export default function CitySelector({ onSelect, onNavigate }) {
  const { cities, citiesLoading, favCities, toggleCollection } = useApp()
  const [search, setSearch] = useState('')
  const [region, setRegion] = useState('Tümü')
  const [onlyWithData, setOnlyWithData] = useState(false)

  const favSet = useMemo(() => new Set(favCities.map(String)), [favCities])

  const stats = useMemo(() => {
    const provs = cities.filter(c => c.isProvince)
    return {
      totalProvinces: provs.length,
      readyProvinces: provs.filter(c => (c.placeCount || 0) > 0).length,
      totalPlaces: cities.filter(c => !c.isTour).reduce((s, c) => s + (c.placeCount || 0), 0),
    }
  }, [cities])

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr')
    return cities
      .filter(c => {
        if (region !== 'Tümü' && c.region !== region) return false
        if (onlyWithData && (c.placeCount || 0) === 0) return false
        if (q) {
          return (
            c.name.toLocaleLowerCase('tr').includes(q) ||
            (c.plateCode && c.plateCode.includes(q)) ||
            (c.region && c.region.toLocaleLowerCase('tr').includes(q))
          )
        }
        return true
      })
      .sort((a, b) => {
        // Önce verisi hazır şehirler, sonra plaka kodu / isim
        if (((b.placeCount || 0) > 0) !== ((a.placeCount || 0) > 0)) {
          return (b.placeCount || 0) > 0 ? 1 : -1
        }
        if (a.plateCode && b.plateCode) return Number(a.plateCode) - Number(b.plateCode)
        return a.name.localeCompare(b.name, 'tr')
      })
  }, [cities, search, region, onlyWithData])

  return (
    <div className="h-full flex bg-[#090614] text-white overflow-hidden">
      <Sidebar active="cities" onNavigate={onNavigate} />

      <div className="flex-1 min-w-0 overflow-y-auto overscroll-contain">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-12 space-y-6">

          {/* Başlık & Kapsama Özeti */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-widest text-purple-300">
                TÜRKİYE 81 İL VERİ ALTYAPISI
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1">
                Şehir & Bölge Rehberi
              </h1>
              <p className="text-[13px] text-white/55 mt-1">
                {stats.totalProvinces} ilin tamamı sistemde tanımlı · {stats.readyProvinces} ilde aktif gezi noktası ({stats.totalPlaces} mekan)
              </p>
            </div>

            <label className="inline-flex items-center gap-2 text-[12.5px] font-semibold text-white/80 cursor-pointer select-none bg-white/[0.05] border border-white/10 px-3.5 py-2 rounded-xl self-start">
              <input
                type="checkbox"
                checked={onlyWithData}
                onChange={(e) => setOnlyWithData(e.target.checked)}
                className="accent-purple-500"
              />
              Sadece verisi hazır şehirler
            </label>
          </div>

          {/* Arama + Bölge Filtresi */}
          <div className="space-y-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="İl adı, plaka kodu (örn. 06, 34, 35) veya bölge ara..."
              className="w-full px-4 py-3 rounded-2xl bg-white/[0.06] border border-white/12 text-[14px] text-white placeholder-white/40 outline-none focus:border-purple-400"
            />
            <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {REGIONS.map(r => (
                <button
                  key={r}
                  onClick={() => setRegion(r)}
                  className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold whitespace-nowrap border transition ${
                    region === r
                      ? 'bg-purple-500/25 border-purple-400/50 text-purple-100'
                      : 'bg-white/[0.04] border-white/10 text-white/60 hover:text-white'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Liste */}
          {citiesLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {[1,2,3,4,5,6,7,8].map(i => <div key={i} className="h-44 rounded-2xl bg-white/[0.05] animate-pulse" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl p-8 text-center bg-white/[0.03] border border-white/10 text-white/60">
              Aramanla eşleşen şehir bulunamadı.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
              {filtered.map(city => {
                const isFav = favSet.has(String(city.id))
                const hasPlaces = (city.placeCount || 0) > 0
                return (
                  <div
                    key={city.id}
                    onClick={() => onSelect?.(city)}
                    className="group relative h-44 rounded-2xl overflow-hidden cursor-pointer border border-white/10 hover:border-purple-400/50 bg-[#141029] transition"
                  >
                    {city.image && (
                      <img
                        src={city.image}
                        alt={city.name}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        onError={(e) => { e.target.style.display = 'none' }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/15" />

                    {/* Plaka & Durum */}
                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                      {city.plateCode && (
                        <span className="px-2 py-0.5 rounded-md text-[10.5px] font-extrabold bg-black/65 border border-white/15">
                          {city.plateCode}
                        </span>
                      )}
                      {city.isTour && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/80 text-black">
                          TUR
                        </span>
                      )}
                      {!hasPlaces && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white/15 text-white/80">
                          Hazırlanıyor
                        </span>
                      )}
                    </div>

                    <button
                      onClick={(e) => { e.stopPropagation(); toggleCollection('city', city.id) }}
                      aria-label="Favori ekle"
                      className={`absolute top-2.5 right-2.5 w-8 h-8 rounded-full flex items-center justify-center border backdrop-blur-md transition ${
                        isFav ? 'bg-pink-500 border-pink-300 text-white' : 'bg-black/45 border-white/20 text-white/80'
                      }`}
                    >
                      {isFav ? '♥' : '♡'}
                    </button>

                    <div className="absolute bottom-3 left-3 right-3">
                      <div className="text-[10.5px] text-purple-200/85 font-semibold">{city.region}</div>
                      <h3 className="text-[16px] font-extrabold text-white leading-tight truncate">{city.name}</h3>
                      <p className="text-[11.5px] text-white/75 mt-0.5">
                        {hasPlaces ? `${city.placeCount} gezi noktası` : 'Henüz mekan eklenmedi'}
                        {city.activeEventCount > 0 ? ` · ${city.activeEventCount} etkinlik` : ''}
                      </p>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
