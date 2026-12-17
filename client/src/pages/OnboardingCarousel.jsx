import { useState } from 'react'

/* ============================================================
   ONBOARDING — perspektifli görsellerle 3 sayfalık tanıtım
   ============================================================ */

const SLIDES = [
  {
    title: 'Rotanı kendin oluştur,\nşehirleri keşfet.',
    subtitle: 'Beğen, ekle, sırala — sana özel günlük plan saniyeler içinde hazır.',
    images: [
      'https://i.pinimg.com/736x/86/4d/9c/864d9c8139bc354b7ac61925df5bad95.jpg',
      'https://i.pinimg.com/1200x/ce/f2/74/cef274e1bc183256c3ba5eb2d1563982.jpg',
      'https://i.pinimg.com/736x/d3/67/42/d36742860ce51cbefc53eef87cd6bb68.jpg',
    ],
  },
  {
    title: 'Etkinlikleri yakala,\nanı yaşa.',
    subtitle: 'Konser, festival, atölye — şehirde olan her şey tek ekranda. Bugün ne yapayım sorusuna cevap.',
    images: [
      'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?w=1200&q=80',
      'https://images.unsplash.com/photo-1490750967868-88aa4486c946?w=1200&q=80',
      'https://images.unsplash.com/photo-1525088553748-01d6e210e00b?w=1200&q=80',
    ],
  },
  {
    title: 'Plan + etkinlik\ntek rotada.',
    subtitle: 'Müze gezisi gündüz, konser akşam — saatlerine göre dizilmiş kusursuz bir gün.',
    images: [
      'https://commons.wikimedia.org/wiki/Special:FilePath/Mevlana_M%C3%BCzesi_02.jpg?width=800',
      'https://commons.wikimedia.org/wiki/Special:FilePath/Whirling_dervishes,_Rumi_Fest_2007.jpg?width=800',
      'https://i.pinimg.com/1200x/64/5d/9a/645d9aa075ca4fe938256fc7c46bebd9.jpg',
    ],
  },
]

export default function OnboardingCarousel({ onComplete, onSkip }) {
  const [idx, setIdx] = useState(0)
  const slide = SLIDES[idx]
  const isLast = idx === SLIDES.length - 1

  const next = () => {
    if (isLast) onComplete?.()
    else setIdx(i => i + 1)
  }

  return (
    <div className="h-full flex flex-col bg-[#0b1020] text-white relative overflow-hidden">
      {/* Mor ambient ışık */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(60% 50% at 50% 30%, rgba(168,85,247,0.15) 0%, transparent 70%)',
      }} />

      {/* İçerik scroll alanı */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 pt-12 pb-4 relative z-10">
        <div className="animate-fade-in-up" key={idx}>
          {/* Başlık */}
          <h1 className="font-bold leading-[1.1] tracking-tight whitespace-pre-line"
              style={{ fontSize: 'clamp(28px, 7.5vw, 42px)' }}>
            {slide.title}
          </h1>
          <p className="text-white/55 text-[14px] leading-relaxed mt-3 max-w-[340px]">
            {slide.subtitle}
          </p>

          {/* Perspektifli görsel kümesi */}
          <div className="mt-10 flex items-center justify-center" style={{ perspective: '1200px' }}>
            <div className="flex items-center justify-center gap-2 sm:gap-3" style={{ transformStyle: 'preserve-3d' }}>
              {/* Sol — küçük, geride */}
              <div
                className="relative w-[80px] h-[180px] sm:w-[100px] sm:h-[220px] rounded-[24px] overflow-hidden flex-shrink-0"
                style={{
                  transform: 'rotateY(28deg) translateZ(-30px)',
                  boxShadow: '0 20px 50px -10px rgba(0,0,0,0.6)',
                  border: '1px solid rgba(255,255,255,0.06)',
                }}
              >
                <img src={slide.images[0]} alt="" className="w-full h-full object-cover"
                     onError={(e) => { e.target.style.display = 'none' }} />
                <div className="absolute inset-0 bg-black/20" />
              </div>

              {/* Orta — büyük, önde */}
              <div
                className="relative w-[180px] h-[280px] sm:w-[220px] sm:h-[340px] rounded-[28px] overflow-hidden flex-shrink-0"
                style={{
                  boxShadow: '0 30px 60px -10px rgba(168,85,247,0.35), 0 20px 40px -10px rgba(0,0,0,0.7)',
                  border: '1px solid rgba(168,85,247,0.20)',
                }}
              >
                <img src={slide.images[1]} alt="" className="w-full h-full object-cover"
                     onError={(e) => { e.target.style.display = 'none' }} />
                {/* Sıcak ışık katmanı */}
                <div className="absolute inset-0" style={{
                  background: 'linear-gradient(180deg, rgba(0,0,0,0) 60%, rgba(168,85,247,0.18) 100%)'
                }} />
              </div>

              {/* Sağ — küçük, geride */}
              <div
                className="relative w-[80px] h-[180px] sm:w-[100px] sm:h-[220px] rounded-[24px] overflow-hidden flex-shrink-0"
                style={{
                  transform: 'rotateY(-28deg) translateZ(-30px)',
                  boxShadow: '0 20px 50px -10px rgba(0,0,0,0.6)',
                  border: '1px solid rgba(255,255,255,0.06)',
                }}
              >
                <img src={slide.images[2]} alt="" className="w-full h-full object-cover"
                     onError={(e) => { e.target.style.display = 'none' }} />
                <div className="absolute inset-0 bg-black/20" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Alt bar — Atla / dots / İleri */}
      <div className="flex-shrink-0 px-6 pb-8 pt-4 flex items-center justify-between relative z-10">
        <button
          onClick={onSkip}
          className="text-white/55 hover:text-white text-[14px] font-medium px-2 py-2"
        >
          Atla
        </button>

        {/* Dots */}
        <div className="flex items-center gap-1.5">
          {SLIDES.map((_, i) => (
            <span
              key={i}
              className="rounded-full transition-all"
              style={{
                width: i === idx ? 22 : 6,
                height: 6,
                background: i === idx ? '#A855F7' : 'rgba(255,255,255,0.22)',
                boxShadow: i === idx ? '0 0 12px rgba(168,85,247,0.7)' : 'none',
              }}
            />
          ))}
        </div>

        <button
          onClick={next}
          className="px-6 py-2.5 rounded-2xl text-white font-semibold text-[14px] active:scale-95 hover:scale-105 transition"
          style={{
            background: 'linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)',
            boxShadow: '0 8px 20px -4px rgba(168,85,247,0.55), inset 0 1px 0 rgba(255,255,255,0.18)',
          }}
        >
          {isLast ? 'Başla' : 'İleri'}
        </button>
      </div>
    </div>
  )
}
