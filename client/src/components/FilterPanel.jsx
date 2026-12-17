import { useState } from 'react'

const CATEGORIES = [
  { value: 'all', label: 'Tümü', icon: '🌍' },
  { value: 'museum', label: 'Müzeler', icon: '🏛️' },
  { value: 'landmark', label: 'Tarihi', icon: '🗼' },
  { value: 'gallery', label: 'Galeri', icon: '🎨' },
  { value: 'shopping', label: 'AVM', icon: '🛍️' },
  { value: 'experience', label: 'Deneyim', icon: '✨' },
  { value: 'park', label: 'Park', icon: '🌳' },
]

const PRICE_LABELS = ['Sadece ücretsiz', 'Bütçe dostu', 'Tüm fiyatlar']

export default function FilterPanel({ filters, setFilters, onClose }) {
  const [local, setLocal] = useState({ ...filters })

  const handleApply = () => {
    setFilters(local)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-lg bg-dark-card border-t border-white/[0.06] rounded-t-3xl p-6 pb-8 animate-slide-up">
        <div className="w-10 h-1 bg-white/10 rounded-full mx-auto mb-6" />
        <h3 className="text-base font-bold text-white mb-5">Filtreler</h3>

        <div className="mb-6">
          <label className="text-[11px] text-light-muted font-semibold uppercase tracking-wider mb-2.5 block">Kategori</label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map(cat => (
              <button
                key={cat.value}
                onClick={() => setLocal(f => ({ ...f, category: cat.value }))}
                className={`px-3 py-2 rounded-xl text-[12px] font-medium transition-all ${
                  local.category === cat.value
                    ? 'bg-primary text-white'
                    : 'bg-white/[0.06] text-light-muted hover:bg-white/[0.1]'
                }`}
              >
                {cat.icon} {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mb-6">
          <label className="text-[11px] text-light-muted font-semibold uppercase tracking-wider mb-2.5 block">
            Bütçe: <span className="text-white normal-case">{PRICE_LABELS[local.maxPrice]}</span>
          </label>
          <input type="range" min="0" max="2" value={local.maxPrice}
            onChange={e => setLocal(f => ({ ...f, maxPrice: parseInt(e.target.value) }))}
            className="w-full accent-primary" />
        </div>

        <div className="mb-6">
          <label className="text-[11px] text-light-muted font-semibold uppercase tracking-wider mb-2.5 block">
            Gezi süresi: <span className="text-white normal-case">{local.maxHours} saat</span>
          </label>
          <input type="range" min="2" max="14" value={local.maxHours}
            onChange={e => setLocal(f => ({ ...f, maxHours: parseInt(e.target.value) }))}
            className="w-full accent-primary" />
        </div>

        <div className="mb-8">
          <label className="text-[11px] text-light-muted font-semibold uppercase tracking-wider mb-2.5 block">Başlangıç saati</label>
          <input type="time" value={local.startTime}
            onChange={e => setLocal(f => ({ ...f, startTime: e.target.value }))}
            className="bg-white/[0.06] text-white px-4 py-2.5 rounded-xl border border-white/[0.06] focus:border-primary outline-none text-sm" />
        </div>

        <button onClick={handleApply}
          className="w-full bg-primary text-white font-semibold py-3.5 rounded-2xl hover:bg-primary-light transition-colors">
          Filtreleri Uygula
        </button>
      </div>
    </div>
  )
}
