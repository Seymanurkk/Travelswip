import { useState } from 'react'

const CATEGORIES = [
  { value: 'all', label: 'Tümü', icon: '🌍' },
  { value: 'landmark', label: 'Tarihi', icon: '🗼' },
  { value: 'museum', label: 'Müzeler', icon: '🏛️' },
  { value: 'nature', label: 'Doğa', icon: '⛰️' },
  { value: 'park', label: 'Park & Sahil', icon: '🌳' },
  { value: 'culture', label: 'Kültür', icon: '🎭' },
  { value: 'food', label: 'Lezzet', icon: '🍽️' },
  { value: 'gallery', label: 'Galeri', icon: '🎨' },
  { value: 'experience', label: 'Deneyim', icon: '✨' },
  { value: 'shopping', label: 'Çarşı & AVM', icon: '🛍️' },
]

const PRICE_LABELS = ['Sadece ücretsiz', 'Ekonomik', 'Orta bütçe', 'Tüm fiyatlar']

export default function FilterPanel({ filters, setFilters, onClose }) {
  const [local, setLocal] = useState({
    category: filters.category ?? 'all',
    maxPrice: filters.maxPrice ?? 3,
    maxHours: filters.maxHours ?? 8,
    startTime: filters.startTime ?? '09:00',
  })

  const handleApply = () => {
    setFilters(local)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-[#0f1729] border-t border-white/10 rounded-t-3xl p-6 pb-8 animate-slide-up max-h-[88vh] overflow-y-auto">
        <div className="w-10 h-1 bg-white/15 rounded-full mx-auto mb-5" />
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-bold text-white">Gezi Filtreleri</h3>
          <button
            onClick={() => setLocal({ category: 'all', maxPrice: 3, maxHours: 8, startTime: '09:00' })}
            className="text-xs text-purple-300 hover:text-purple-200 font-semibold"
          >
            Sıfırla
          </button>
        </div>

        <div className="mb-6">
          <label className="text-[11px] text-light-muted font-semibold uppercase tracking-wider mb-2.5 block">Kategori</label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map(cat => (
              <button
                key={cat.value}
                onClick={() => setLocal(f => ({ ...f, category: cat.value }))}
                className={`px-3 py-2 rounded-xl text-[12px] font-medium transition-all border ${
                  local.category === cat.value
                    ? 'bg-purple-500 text-white border-purple-400 shadow-md shadow-purple-500/30'
                    : 'bg-white/[0.05] text-white/70 border-white/10 hover:bg-white/[0.09]'
                }`}
              >
                {cat.icon} {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <label className="text-[11px] text-light-muted font-semibold uppercase tracking-wider mb-2.5 block">
            Bütçe: <span className="text-white normal-case">{PRICE_LABELS[local.maxPrice] || 'Tüm fiyatlar'}</span>
          </label>
          <input
            type="range"
            min="0"
            max="3"
            value={local.maxPrice}
            onChange={e => setLocal(f => ({ ...f, maxPrice: parseInt(e.target.value, 10) }))}
            className="w-full accent-purple-500"
          />
          <div className="flex justify-between text-[10px] text-white/40 mt-1">
            <span>Ücretsiz</span>
            <span>Ekonomik</span>
            <span>Orta</span>
            <span>Tümü</span>
          </div>
        </div>

        <div className="mb-6">
          <label className="text-[11px] text-light-muted font-semibold uppercase tracking-wider mb-2.5 block">
            Günlük gezi süresi: <span className="text-white normal-case">{local.maxHours} saat</span>
          </label>
          <input
            type="range"
            min="2"
            max="14"
            value={local.maxHours}
            onChange={e => setLocal(f => ({ ...f, maxHours: parseInt(e.target.value, 10) }))}
            className="w-full accent-purple-500"
          />
        </div>

        <div className="mb-8">
          <label className="text-[11px] text-light-muted font-semibold uppercase tracking-wider mb-2.5 block">Başlangıç saati</label>
          <input
            type="time"
            value={local.startTime}
            onChange={e => setLocal(f => ({ ...f, startTime: e.target.value }))}
            className="bg-white/[0.06] text-white px-4 py-2.5 rounded-xl border border-white/10 focus:border-purple-400 outline-none text-sm"
          />
        </div>

        <button
          onClick={handleApply}
          className="w-full text-white font-semibold py-3.5 rounded-2xl transition-all active:scale-[0.98]"
          style={{
            background: 'linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)',
            boxShadow: '0 10px 26px -6px rgba(168,85,247,0.55)',
          }}
        >
          Filtreleri Uygula
        </button>
      </div>
    </div>
  )
}
