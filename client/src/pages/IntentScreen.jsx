/* ============================================================
   INTENT SCREEN — "Bugün ne yapmak istersin?"
   Tatil Planla (gezi yerleri) vs Bugünkü Etkinlikler
   ============================================================ */

const IconCompass = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <circle cx="12" cy="12" r="10" />
    <path d="M16.24 7.76L14.12 14.12 7.76 16.24 9.88 9.88l6.36-2.12z" />
  </svg>
)

const IconTicket = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M2 9V7a2 2 0 012-2h16a2 2 0 012 2v2a3 3 0 100 6v2a2 2 0 01-2 2H4a2 2 0 01-2-2v-2a3 3 0 100-6z" />
    <path d="M13 5v14" />
  </svg>
)

const IconArrowRight = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M5 12h14M13 5l7 7-7 7" />
  </svg>
)

const IconBack = (p) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" {...p}>
    <path d="M15 18l-6-6 6-6" />
  </svg>
)

export default function IntentScreen({ city, onSelect, onBack }) {
  return (
    <div className="h-full flex flex-col bg-[#0b1020] text-white relative overflow-hidden">
      {/* Mor ambient ışık */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background:
          'radial-gradient(50% 40% at 30% 0%, rgba(168,85,247,0.18) 0%, transparent 70%),' +
          'radial-gradient(45% 38% at 80% 100%, rgba(59,130,246,0.16) 0%, transparent 70%)',
      }} />

      {/* Üst bar */}
      <div className="flex-shrink-0 px-5 pt-5 pb-3 flex items-center gap-3 z-10">
        {onBack && (
          <button
            onClick={onBack}
            className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/10 text-white flex items-center justify-center active:scale-95 transition"
            aria-label="Geri"
          >
            <IconBack className="w-5 h-5" />
          </button>
        )}
        {/* Adım göstergesi: 2 / 3 */}
        <div className="flex items-center gap-1 ml-auto">
          <span className="w-6 h-1.5 rounded-full bg-white/15" />
          <span className="w-10 h-1.5 rounded-full" style={{
            background: 'linear-gradient(90deg, #A855F7 0%, #EC4899 100%)',
            boxShadow: '0 0 10px rgba(168,85,247,0.6)',
          }} />
          <span className="w-6 h-1.5 rounded-full bg-white/15" />
        </div>
      </div>

      {/* İçerik */}
      <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-6 z-10">
        {city && (
          <p className="text-[11px] text-purple-300 font-bold tracking-[0.16em] uppercase mb-2">
            {city.name}
          </p>
        )}
        <h1 className="font-bold leading-[1.1] tracking-tight" style={{ fontSize: 'clamp(28px, 7vw, 38px)' }}>
          Bugün ne yapmak<br />istersin?
        </h1>
        <p className="text-white/55 text-[13px] leading-relaxed mt-3 max-w-[320px]">
          Sana en uygun deneyimi birlikte oluşturalım <span className="text-purple-300">✨</span>
        </p>

        {/* 2 SEÇİM KARTI */}
        <div className="mt-8 space-y-4">
          <ChoiceCard
            onClick={() => onSelect?.('tour')}
            icon={<IconCompass className="w-7 h-7" />}
            title="Tatil Planla"
            description="Gezilecek yerleri keşfet, rota oluştur ve unutulmaz anılar biriktir."
            gradient="linear-gradient(135deg, #A855F7 0%, #7C3AED 100%)"
            shadow="rgba(168,85,247,0.45)"
          />
          <ChoiceCard
            onClick={() => onSelect?.('today')}
            icon={<IconTicket className="w-7 h-7" />}
            title="Bugünkü Etkinlikler"
            description="Bugün şehrinde neler var: konser, etkinlik ve daha fazlası."
            gradient="linear-gradient(135deg, #3B82F6 0%, #6366F1 100%)"
            shadow="rgba(59,130,246,0.45)"
          />
        </div>

        <p className="text-[11px] text-white/40 text-center mt-6 leading-relaxed">
          Seçimini sonra istediğin zaman değiştirebilirsin.
        </p>
      </div>
    </div>
  )
}

function ChoiceCard({ onClick, icon, title, description, gradient, shadow }) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left rounded-3xl p-5 active:scale-[0.98] hover:scale-[1.02] transition group border border-white/10 relative overflow-hidden"
      style={{
        background: gradient,
        boxShadow: `0 16px 40px -10px ${shadow}, inset 0 1px 0 rgba(255,255,255,0.18)`,
      }}
    >
      {/* Hafif noise/parıltı */}
      <div className="absolute inset-0 pointer-events-none" style={{
        background: 'radial-gradient(60% 80% at 80% 0%, rgba(255,255,255,0.18) 0%, transparent 70%)',
      }} />

      <div className="relative flex items-center gap-4">
        {/* İkon kutusu */}
        <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white flex-shrink-0">
          {icon}
        </div>

        {/* Metin */}
        <div className="flex-1 min-w-0">
          <h3 className="text-white font-bold text-[18px] leading-tight">{title}</h3>
          <p className="text-white/85 text-[12px] mt-1 leading-snug">{description}</p>
        </div>

        {/* Ok */}
        <div className="w-9 h-9 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center text-white flex-shrink-0 group-hover:translate-x-1 transition-transform">
          <IconArrowRight className="w-4 h-4" />
        </div>
      </div>
    </button>
  )
}
