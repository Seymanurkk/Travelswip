import { useEffect, useRef, useState } from 'react'

/**
 * Element görüş alanına girince true döner. Bir kez girince kalıcı (kaybolmaz).
 * Kullanım:
 *   const [ref, inView] = useInView()
 *   <div ref={ref} className={inView ? 'is-visible' : ''}>...</div>
 */
export default function useInView({ rootMargin = '-10% 0px -10% 0px', threshold = 0.1 } = {}) {
  const ref = useRef(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el || inView) return
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            setInView(true)
            io.disconnect()
            break
          }
        }
      },
      { rootMargin, threshold }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [inView, rootMargin, threshold])

  return [ref, inView]
}
