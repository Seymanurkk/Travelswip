import { useState } from 'react'

const INTERESTS = [
  {
    id: 'museum',
    label: 'Müzeler',
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M3 10h18M5 10V7l7-4 7 4v3M7 10v8M11 10v8M15 10v8M19 10v8" />
      </svg>
    ),
    image: 'https://i.pinimg.com/736x/54/71/bc/5471bc366315457b4c5590909d8a9ec4.jpg',
    tags: ['müze', 'tarih', 'arkeoloji', 'sanat'],
  },
  {
    id: 'religion',
    label: 'Camiler & Mabetler',
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v3M9 8a3 3 0 016 0v2M5 22V11a7 7 0 0114 0v11M5 22h14M9 22v-5a3 3 0 016 0v5" />
      </svg>
    ),
    image: 'https://i.pinimg.com/736x/08/09/0f/08090f4e51cf14a6fbca92065d9b8229.jpg',
    tags: ['din', 'cami', 'mabet', 'kilise', 'mimari'],
  },
  {
    id: 'history',
    label: 'Tarihî Yerler',
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V8M9 21V8M15 21V8M19 21V8M3 8h18L12 3 3 8z" />
      </svg>
    ),
    image: 'https://i.pinimg.com/1200x/2d/cc/4b/2dcc4bbc32655bcb8fd2706570b06bb6.jpg',
    tags: ['tarih', 'antik', 'savaş', 'kale', 'saray', 'anıt'],
  },
  {
    id: 'festival',
    label: 'Festivaller',
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 21l7-18 7 18M9 21l3-7 3 7M5 21h14" />
      </svg>
    ),
    image: '/categories/festival.jpg',
    tags: ['festival', 'etkinlik', 'konser', 'lale'],
  },
  {
    id: 'nature',
    label: 'Doğa & Macera',
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 20l5-9 4 7 3-5 6 7H3z" />
      </svg>
    ),
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Lake_near_Sunnig_Grat_summit.JPG?width=1400',
    tags: ['doğa', 'yürüyüş', 'macera', 'göl', 'dağ', 'kamp'],
  },
  {
    id: 'beach',
    label: 'Plajlar & Deniz',
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 16c2-1 4-1 6 0s4 1 6 0 4-1 6 0M3 20c2-1 4-1 6 0s4 1 6 0 4-1 6 0M12 11V3M12 3l4 3M12 3L8 6" />
      </svg>
    ),
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Anantara_Kihavah_-_Aerial_Hero_Shot_2024.jpg?width=1400',
    tags: ['plaj', 'deniz', 'dalış', 'koy'],
  },
  {
    id: 'gallery',
    label: 'Sanat Galerileri',
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M7 21l3-7 4 4 7-12M3 5h18v16H3z" />
      </svg>
    ),
    image: 'https://i.pinimg.com/1200x/60/ab/91/60ab91717705738ca3f7085b1b02d87d.jpg',
    tags: ['sanat', 'modern', 'kültür'],
  },
  {
    id: 'shopping',
    label: 'Alışveriş',
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l-1 12H6L5 9z" />
      </svg>
    ),
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/North_view_in_Galleria_Vittorio_Emanuele_II_from_rotunda.jpg?width=1400',
    tags: ['alışveriş', 'çarşı', 'pazar'],
  },
  {
    id: 'food',
    label: 'Yeme & Lokal Mutfak',
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v18M5 8h6v3a3 3 0 01-6 0V8zM19 3v18M16 3v8h6V3" />
      </svg>
    ),
    image: 'https://commons.wikimedia.org/wiki/Special:FilePath/Doner_kebab%2C_Istanbul%2C_Turkey.JPG?width=1400',
    tags: ['yemek', 'kebap', 'meyhane', 'lokanta', 'gastronomi'],
  },
  {
    id: 'romantic',
    label: 'Romantik & Manzara',
    icon: (
      <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
      </svg>
    ),
    image: 'https://i.pinimg.com/736x/1c/4a/dd/1c4addaaf41d18c4dc1e4fe3510ea79c.jpg',
    tags: ['romantik', 'manzara', 'gün batımı', 'fotoğraf'],
  },
]

function PreviewButtons() {
  return (
    <div className="flex gap-2 items-center">
      <span className="w-7 h-7 rounded-full flex items-center justify-center"
        style={{ background: 'linear-gradient(180deg,#FF5A4D 0%,#C0392B 100%)', boxShadow: '0 0 10px rgba(231,76,60,0.5)' }}>
        <svg className="w-3 h-3" stroke="white" fill="none" strokeWidth={3} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </span>
      <span className="w-6 h-6 rounded-full flex items-center justify-center"
        style={{ background: 'linear-gradient(180deg,#4F8CFF 0%,#2563EB 100%)', boxShadow: '0 0 10px rgba(59,130,246,0.5)' }}>
        <svg className="w-3 h-3" stroke="white" fill="none" strokeWidth={3} viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4M12 16h.01" />
        </svg>
      </span>
      <span className="w-7 h-7 rounded-full flex items-center justify-center"
        style={{ background: 'linear-gradient(180deg,#2BD96B 0%,#1F8B4C 100%)', boxShadow: '0 0 10px rgba(39,174,96,0.5)' }}>
        <svg className="w-3.5 h-3.5" fill="white" viewBox="0 0 24 24">
          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
        </svg>
      </span>
    </div>
  )
}

export default function WelcomeScreen({ onComplete }) {
  const [selected, setSelected] = useState([])

  const toggle = (id) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleContinue = () => {
    const tags = selected.flatMap((id) => INTERESTS.find((i) => i.id === id)?.tags || [])
    onComplete([...new Set(tags)])
  }

  return (
    <div className="h-full flex flex-col bg-luxury bg-noise overflow-hidden">
      {/* Header */}
      <div className="pt-8 pb-5 px-6 text-center z-10">
        <h1 className="text-[15px] font-bold text-white">Hoş geldin</h1>
        <p className="text-[20px] font-bold tracking-tight mt-0.5">
          <span className="text-white">Travel</span>
          <span className="text-primary-light">Swipe</span>
        </p>
        <p className="text-light-muted text-[12px] mt-3 leading-relaxed">
          Sana özel rotalar önerelim.<br />Nereden başlamak istersin?
        </p>
      </div>

      {/* Grid */}
      <div className="flex-1 overflow-y-auto px-4 pb-3 z-10">
        <div className="grid grid-cols-2 gap-3">
          {INTERESTS.map((interest, i) => {
            const isSelected = selected.includes(interest.id)
            return (
              <button
                key={interest.id}
                onClick={() => toggle(interest.id)}
                className={`neon-card group relative rounded-2xl overflow-hidden animate-fade-in-up ${isSelected ? 'is-selected' : ''}`}
                style={{
                  aspectRatio: '4 / 3',
                  animationDelay: `${i * 0.05}s`,
                  animationFillMode: 'both',
                }}
              >
                {/* Image */}
                <img
                  src={interest.image}
                  alt={interest.label}
                  className="absolute inset-0 w-full h-full object-cover"
                  draggable={false}
                  loading="lazy"
                />

                {/* Cinematic dark gradient (bottom heavy) */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent pointer-events-none" />
                {/* Top inner highlight */}
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/20 to-transparent pointer-events-none" />

                {/* Glass label bottom */}
                <div className="absolute bottom-2.5 left-2.5 right-2.5">
                  <div
                    className="flex items-center gap-2 px-3 py-2 rounded-xl"
                    style={{
                      background: 'rgba(15,23,42,0.45)',
                      backdropFilter: 'blur(18px) saturate(150%)',
                      WebkitBackdropFilter: 'blur(18px) saturate(150%)',
                      border: '1px solid rgba(255,255,255,0.10)',
                    }}
                  >
                    <span className="text-white">{interest.icon}</span>
                    <span className="text-white text-[14px] font-semibold tracking-tight leading-none">
                      {interest.label}
                    </span>
                  </div>
                </div>

                {/* Selected check overlay */}
                {isSelected && (
                  <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full flex items-center justify-center animate-fade-in"
                    style={{
                      background: 'linear-gradient(180deg, #4F8CFF 0%, #2563EB 100%)',
                      boxShadow: '0 4px 12px -2px rgba(59,130,246,0.65), inset 0 1px 0 0 rgba(255,255,255,0.25)',
                    }}>
                    <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Footer — preview buttons + message + skip */}
      <div className="px-4 pb-6 pt-3 flex items-center justify-between gap-3 z-10">
        <PreviewButtons />
        <div className="flex-1 text-center">
          <button
            onClick={handleContinue}
            disabled={selected.length === 0}
            className={`block w-full text-[12.5px] font-semibold transition-colors ${
              selected.length > 0 ? 'text-white' : 'text-light-muted cursor-not-allowed'
            }`}
          >
            {selected.length > 0 ? `${selected.length} ilgi alanı seçildi →` : 'En az 1 ilgi alanı seç'}
          </button>
          <button
            onClick={() => onComplete([])}
            className="text-light-muted/70 text-[11px] mt-0.5 hover:text-white/70 transition-colors"
          >
            Atla, hepsini göster
          </button>
        </div>
        <PreviewButtons />
      </div>
    </div>
  )
}
