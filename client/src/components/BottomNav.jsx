/* ============================================================
   BOTTOM NAV — 5 sekme + ortada gradient FAB
   Referans: 'Keşfet / Rotalarım / + / Etkinlikler / Profil'
   ============================================================ */

const Icon = ({ d, fill = 'none', size = 22, strokeWidth = 2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={fill === 'none' ? 'currentColor' : 'none'} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    {Array.isArray(d) ? d.map((p, i) => <path key={i} d={p} />) : <path d={d} />}
  </svg>
)

const ICONS = {
  compass: 'M12 2a10 10 0 100 20 10 10 0 000-20zM16.24 7.76L14.12 14.12 7.76 16.24 9.88 9.88l6.36-2.12z',
  bookmark: 'M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z',
  ticket: ['M2 9V7a2 2 0 012-2h16a2 2 0 012 2v2', 'M2 9a3 3 0 010 6v2a2 2 0 002 2h16a2 2 0 002-2v-2a3 3 0 010-6V7', 'M13 5v14'],
  user: ['M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2', 'M12 11a4 4 0 100-8 4 4 0 000 8z'],
  plus: 'M12 5v14M5 12h14',
}

export default function BottomNav({ active = 'discover', onChange }) {
  const items = [
    { key: 'discover', label: 'Keşfet', icon: ICONS.compass },
    { key: 'routes',   label: 'Rotalarım', icon: ICONS.bookmark },
    { key: 'fab',      label: 'Yeni Rota', isFab: true },
    { key: 'events',   label: 'Etkinlikler', icon: ICONS.ticket },
    { key: 'profile',  label: 'Profil', icon: ICONS.user },
  ]

  return (
    <div className="flex-shrink-0 relative">
      {/* Gradient fade above for legibility */}
      <div
        className="absolute -top-6 left-0 right-0 h-6 pointer-events-none"
        style={{ background: 'linear-gradient(180deg, rgba(11,16,32,0) 0%, rgba(11,16,32,0.9) 100%)' }}
      />
      <nav
        className="px-3 pb-4 pt-2 flex items-end justify-between gap-1 border-t border-white/[0.06]"
        style={{ background: '#0b1020' }}
      >
        {items.map((item) => {
          if (item.isFab) {
            return (
              <div key={item.key} className="relative flex-shrink-0 -mt-7">
                {/* Geniş yavaş nefes halkası */}
                <span className="absolute inset-0 rounded-full pointer-events-none animate-fab-breathe"
                      style={{ background: 'rgba(236,72,153,0.40)' }} />
                {/* İkinci hızlı pulse halka */}
                <span className="absolute inset-0 rounded-full pointer-events-none animate-fab-pulse"
                      style={{ background: 'rgba(168,85,247,0.55)' }} />
                <button
                  onClick={() => onChange?.('fab')}
                  aria-label={item.label}
                  className="relative w-14 h-14 rounded-full flex items-center justify-center text-white active:scale-90 hover:scale-110 transition-all duration-300 overflow-hidden"
                  style={{
                    background: 'linear-gradient(135deg, #C084FC 0%, #A855F7 30%, #7C3AED 55%, #EC4899 100%)',
                    boxShadow:
                      '0 10px 40px -4px rgba(168,85,247,0.85), ' +
                      '0 0 0 4px #0b1020, ' +
                      '0 0 0 5px rgba(168,85,247,0.55), ' +
                      '0 0 40px 0 rgba(236,72,153,0.65), ' +
                      '0 0 80px 0 rgba(168,85,247,0.35), ' +
                      'inset 0 1px 0 rgba(255,255,255,0.35), ' +
                      'inset 0 -2px 0 rgba(0,0,0,0.20)',
                  }}
                >
                  {/* Üst beyaz reflection — kabarcık hissi */}
                  <span className="absolute top-0 inset-x-2 h-1/2 rounded-t-full pointer-events-none opacity-50" style={{
                    background: 'linear-gradient(180deg, rgba(255,255,255,0.40) 0%, transparent 100%)',
                  }} />
                  {/* Animasyonlu shine */}
                  <span className="absolute inset-y-0 -left-1/3 w-1/3 pointer-events-none animate-shine" style={{
                    background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.50) 50%, transparent 100%)',
                    transform: 'skewX(-20deg)',
                  }} />
                  {/* İçeride mini sparkle */}
                  <span className="absolute top-2 left-2.5 w-1 h-1 rounded-full bg-white/90 pointer-events-none" style={{ boxShadow: '0 0 8px rgba(255,255,255,1)' }} />
                  <Icon d={ICONS.plus} size={26} strokeWidth={2.6} />
                </button>
              </div>
            )
          }
          const isActive = active === item.key
          return (
            <button
              key={item.key}
              onClick={() => onChange?.(item.key)}
              className={`flex-1 flex flex-col items-center gap-1 py-1.5 rounded-xl transition-all duration-300 ${
                isActive ? 'text-purple-300' : 'text-white/45 hover:text-white/80 hover:-translate-y-0.5'
              }`}
            >
              <Icon
                d={item.icon}
                fill={isActive ? 'currentColor' : 'none'}
                size={22}
                strokeWidth={isActive ? 0 : 2}
              />
              <span className="text-[10px] font-semibold leading-none">{item.label}</span>
              {isActive && (
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400" style={{ boxShadow: '0 0 10px rgba(168,85,247,0.95), 0 0 20px rgba(168,85,247,0.5)' }} />
              )}
            </button>
          )
        })}
      </nav>
    </div>
  )
}
