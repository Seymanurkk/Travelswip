/* ============================================================
   SIDEBAR — sol navigasyon paneli (premium glass)
   Width: 240px, full height, glassmorphism
   ============================================================ */

const NAV_ICONS = {
  compass:  'M12 2a10 10 0 100 20 10 10 0 000-20zM16.24 7.76L14.12 14.12 7.76 16.24 9.88 9.88l6.36-2.12z',
  search:   'M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z',
  bookmark: 'M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z',
  ticket:   'M2 9V7a2 2 0 012-2h16a2 2 0 012 2v2a3 3 0 100 6v2a2 2 0 01-2 2H4a2 2 0 01-2-2v-2a3 3 0 100-6zM13 5v14',
  heart:    'M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z',
  user:     'M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2M12 11a4 4 0 100-8 4 4 0 000 8z',
  shield:   'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
}

const ITEMS = [
  { key: 'discover',  label: 'Keşfet',      icon: 'compass'  },
  { key: 'search',    label: 'Arama',       icon: 'search'   },
  { key: 'routes',    label: 'Rotalarım',   icon: 'bookmark' },
  { key: 'events',    label: 'Etkinlikler', icon: 'ticket'   },
  { key: 'favorites', label: 'Favorilerim', icon: 'heart'    },
  { key: 'profile',   label: 'Profil',      icon: 'user'     },
  { key: 'admin',     label: 'Yönetim',     icon: 'shield'   },
]

export default function Sidebar({ active = 'discover', onNavigate, eventCount = 0 }) {
  return (
    <aside
      className="hidden lg:flex flex-col w-[240px] flex-shrink-0 px-4 py-5 relative z-10"
      style={{
        background: '#0a0615',
      }}
    >
      {/* LOGO */}
      <div className="flex items-center gap-2 px-2 mb-7">
        <div
          className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{
            background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)',
            boxShadow: '0 6px 18px -4px rgba(124,58,237,0.55), inset 0 1px 0 rgba(255,255,255,0.20)',
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M16.24 7.76L14.12 14.12 7.76 16.24 9.88 9.88l6.36-2.12z" />
          </svg>
        </div>
        <span className="text-[17px] font-bold tracking-tight">
          <span className="text-white">Travel</span><span className="text-purple-400">Swipe</span>
        </span>
      </div>

      {/* MENU */}
      <nav className="flex flex-col gap-1.5">
        {ITEMS.map((item) => {
          const isActive = active === item.key
          return (
            <button
              key={item.key}
              onClick={() => onNavigate?.(item.key)}
              className="menu-item flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13.5px] font-semibold transition-all duration-300 text-left"
              style={isActive ? {
                background: 'linear-gradient(90deg, #7c3aed 0%, #ec4899 100%)',
                color: '#fff',
                boxShadow: '0 0 24px rgba(236,72,153,0.50), 0 8px 22px -6px rgba(124,58,237,0.55), inset 0 1px 0 rgba(255,255,255,0.18)',
              } : {
                background: 'transparent',
                color: 'rgba(255,255,255,0.65)',
              }}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d={NAV_ICONS[item.icon]} />
              </svg>
              {item.label}
            </button>
          )
        })}
      </nav>

      {/* SPACER — bottom card aşağı yaslansın */}
      <div className="flex-1" />

      {/* BOTTOM CARD — Bu hafta Türkiye'de */}
      <div
        className="relative rounded-2xl p-4 overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)',
          boxShadow: '0 16px 36px -10px rgba(236,72,153,0.50), 0 0 32px -10px rgba(124,58,237,0.55), inset 0 1px 0 rgba(255,255,255,0.18)',
        }}
      >
        {/* iç parıltı */}
        <div className="absolute -top-8 -right-8 w-24 h-24 rounded-full pointer-events-none" style={{
          background: 'radial-gradient(circle, rgba(255,255,255,0.30) 0%, transparent 70%)',
        }} />
        <div className="relative">
          <div className="text-[18px] mb-1.5">🔥</div>
          <p className="text-white font-bold text-[13px] leading-tight">Bu hafta<br/>Türkiye'de</p>
          <p className="text-white/85 text-[10.5px] mt-1.5 leading-snug">
            {eventCount > 0 ? `${eventCount} aktif etkinlik seni bekliyor!` : 'Güncel etkinlikleri keşfet'}
          </p>
          <button
            onClick={() => onNavigate?.('events')}
            className="mt-3 w-full py-2 rounded-xl text-[12px] font-bold text-purple-700 bg-white active:scale-95 hover:scale-[1.02] transition"
            style={{ boxShadow: '0 6px 16px -4px rgba(0,0,0,0.30), inset 0 1px 0 rgba(255,255,255,0.50)' }}
          >
            Göz At →
          </button>
        </div>
      </div>
    </aside>
  )
}
