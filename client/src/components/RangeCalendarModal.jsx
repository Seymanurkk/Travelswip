import { useEffect, useMemo, useState } from 'react'

/* ============================================================
   RANGE CALENDAR MODAL — premium glassmorphic takvim
   - Range selection (start + end)
   - Blur backdrop, neon gradient highlights
   ============================================================ */

const TR_DAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
const TR_MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']

function toISODate(d) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
function startOfDay(d) { const x = new Date(d); x.setHours(0,0,0,0); return x }
function sameDay(a, b) { return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate() }
function inRange(d, start, end) {
  if (!start || !end) return false
  const t = startOfDay(d).getTime()
  const a = startOfDay(start).getTime()
  const b = startOfDay(end).getTime()
  return t > Math.min(a,b) && t < Math.max(a,b)
}

export default function RangeCalendarModal({ open, start, end, minDate, onApply, onClose }) {
  const today = useMemo(() => startOfDay(new Date()), [])
  const initialStart = start ? startOfDay(new Date(start)) : null
  const initialEnd   = end   ? startOfDay(new Date(end))   : null

  const [tempStart, setTempStart] = useState(initialStart)
  const [tempEnd, setTempEnd]     = useState(initialEnd)
  const [viewMonth, setViewMonth] = useState(() => {
    const base = initialStart || today
    return new Date(base.getFullYear(), base.getMonth(), 1)
  })

  // open değişince state sıfırla
  useEffect(() => {
    if (!open) return
    setTempStart(start ? startOfDay(new Date(start)) : null)
    setTempEnd(end ? startOfDay(new Date(end)) : null)
    const base = (start ? new Date(start) : today)
    setViewMonth(new Date(base.getFullYear(), base.getMonth(), 1))
  }, [open])

  // ESC ile kapat
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  const min = minDate ? startOfDay(new Date(minDate)) : today

  // Ay grid hesapla — ISO hafta (Pzt başlar)
  const year = viewMonth.getFullYear()
  const month = viewMonth.getMonth()
  const firstOfMonth = new Date(year, month, 1)
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const dowMon = (firstOfMonth.getDay() + 6) % 7 // Pzt=0
  const cells = []
  // Önceki ay boş hücreleri
  for (let i = 0; i < dowMon; i++) cells.push(null)
  for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d))
  while (cells.length % 7 !== 0) cells.push(null)

  const handleDayClick = (d) => {
    if (!d) return
    if (d < min) return
    // İlk tıklama veya zaten bir aralık varsa: yeni başlangıç
    if (!tempStart || (tempStart && tempEnd)) {
      setTempStart(d); setTempEnd(null)
      return
    }
    // İkinci tıklama: bitişi belirle (ters seçilirse swap)
    if (d < tempStart) {
      setTempEnd(tempStart); setTempStart(d)
    } else {
      setTempEnd(d)
    }
  }

  const goPrev = () => setViewMonth(new Date(year, month - 1, 1))
  const goNext = () => setViewMonth(new Date(year, month + 1, 1))

  const apply = () => {
    if (!tempStart) return
    const finalEnd = tempEnd || tempStart
    const days = Math.round((startOfDay(finalEnd).getTime() - startOfDay(tempStart).getTime()) / (1000*60*60*24)) + 1
    onApply?.({ start: toISODate(tempStart), end: toISODate(finalEnd), days })
  }

  return (
    <div
      className="fixed inset-0 z-[5000] flex items-center justify-center p-4 animate-fade-in"
      style={{ background: 'rgba(8,4,16,0.65)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)' }}
      onClick={onClose}
    >
      <div
        className="calendar-modal relative w-full max-w-[420px] overflow-hidden animate-cal-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Gradient border halkası */}
        <div className="absolute inset-0 pointer-events-none rounded-[24px]" style={{
          padding: '1px',
          background: 'linear-gradient(135deg, #7c3aed, #ec4899, #3b82f6)',
          WebkitMask: 'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          opacity: 0.45,
        }} />

        {/* Header */}
        <div className="relative pb-3 flex items-center justify-between">
          <button
            onClick={goPrev}
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/[0.05] border border-white/10 text-white/85 active:scale-95 hover:bg-white/[0.10] transition"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <div className="text-center">
            <div className="text-[15px] font-bold text-white tracking-tight">{TR_MONTHS[month]} {year}</div>
            <div className="text-[10px] text-white/45 mt-0.5 tracking-[0.14em] font-bold">TARİH ARALIĞI SEÇ</div>
          </div>
          <button
            onClick={goNext}
            className="w-9 h-9 rounded-xl flex items-center justify-center bg-white/[0.05] border border-white/10 text-white/85 active:scale-95 hover:bg-white/[0.10] transition"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18l6-6-6-6" />
            </svg>
          </button>
        </div>

        {/* Day name header */}
        <div className="relative grid grid-cols-7 mb-2">
          {TR_DAYS_SHORT.map((d, i) => (
            <div key={i} className="text-center text-[10.5px] text-white/45 font-bold tracking-wider py-1">{d}</div>
          ))}
        </div>

        {/* Day grid */}
        <div className="relative grid grid-cols-7 gap-y-1 mb-4">
          {cells.map((d, i) => {
            if (!d) return <div key={i} className="aspect-square" />
            const disabled = d < min
            const isStart = tempStart && sameDay(d, tempStart)
            const isEnd   = tempEnd   && sameDay(d, tempEnd)
            const isSingle = tempStart && !tempEnd && isStart
            const isInRange = inRange(d, tempStart, tempEnd)
            const isToday = sameDay(d, today)
            const isSelected = isStart || isEnd

            // Class kompozisyonu — spec range bağlama
            const classes = ['day', 'aspect-square', 'flex', 'items-center', 'justify-center', 'text-[13px]', 'font-semibold']
            if (disabled) classes.push('day-disabled')
            if (isInRange && !isSelected) classes.push('day-range')
            if (isSelected) {
              classes.push('day-selected')
              // Range bağlama: start solu yuvarlak, end sağı yuvarlak
              if (tempStart && tempEnd && !sameDay(tempStart, tempEnd)) {
                if (isStart) classes.push('day-range-start')
                if (isEnd) classes.push('day-range-end')
              } else {
                classes.push('day-single')
              }
            } else if (isInRange) {
              // Range orta hücreleri köşesiz
            } else {
              // Normal hücre — yuvarlak köşeler
              classes.push('rounded-xl')
            }

            return (
              <button
                key={i}
                disabled={disabled}
                onClick={() => handleDayClick(d)}
                className={classes.join(' ')}
                style={
                  !isSelected && !isInRange && isToday ? {
                    border: '1px solid rgba(168,85,247,0.50)',
                    background: 'rgba(168,85,247,0.08)',
                  } : undefined
                }
              >
                {d.getDate()}
              </button>
            )
          })}
        </div>

        {/* Footer — Apply / Cancel */}
        <div className="relative pt-2 flex items-center gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-xl text-white/75 font-semibold text-[13px] border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] active:scale-95 transition"
          >
            Vazgeç
          </button>
          <button
            onClick={apply}
            disabled={!tempStart}
            className="flex-1 py-3 rounded-xl text-white font-bold text-[13px] active:scale-95 hover:scale-[1.02] transition disabled:opacity-40 disabled:cursor-not-allowed relative overflow-hidden"
            style={{
              background: 'linear-gradient(90deg, #7c3aed 0%, #ec4899 50%, #3b82f6 100%)',
              boxShadow: '0 10px 28px -6px rgba(124,58,237,0.55), 0 0 28px -6px rgba(236,72,153,0.45), inset 0 1px 0 rgba(255,255,255,0.20)',
            }}
          >
            Onayla
          </button>
        </div>
      </div>
    </div>
  )
}
