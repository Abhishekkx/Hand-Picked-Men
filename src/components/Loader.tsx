import { useEffect, useRef, useState } from 'react'
import { useCatalog } from '../data/catalog'
import { calm, holdScroll, useFrame } from '../lib/motion'

/** A needle runs a line of stitches while things load. Then the jacket opens. */
export function Loader({ stage }: { stage: boolean }) {
  const { status } = useCatalog(), [fonts, setFonts] = useState(false), [state, setState] = useState<'sew' | 'open' | 'gone'>('sew'), [late, setLate] = useState(false)
  const line = useRef<HTMLDivElement>(null), needle = useRef<SVGSVGElement>(null), at = useRef(0)
  const goal = late ? 1 : [0.2, fonts && 0.2, status !== 'loading' && 0.25, stage && 0.35].reduce<number>((a, b) => a + (b || 0), 0)
  useEffect(() => {
    document.getElementById('boot')?.remove()
    holdScroll(true)
    void Promise.all([document.fonts.load('40px "Rozha One"'), document.fonts.load('600 16px "Anek Latin Variable"')]).finally(() => setFonts(true))
    const t = setTimeout(() => setLate(true), 4500) // never keep anyone waiting on a slow connection
    return () => clearTimeout(t)
  }, [])
  useFrame((f) => {
    if (state !== 'sew') return
    at.current = Math.min(goal, at.current + f.dt * (0.9 + (goal - at.current) * 1.6))
    const v = at.current
    if (line.current && needle.current) {
      line.current.style.clipPath = `inset(-20px ${((1 - v) * 100).toFixed(2)}% -20px 0)`
      needle.current.style.transform = `translate(${(v * line.current.offsetWidth).toFixed(1)}px, ${(Math.sin(v * 44) * 5).toFixed(1)}px) rotate(${(Math.cos(v * 44) * 9).toFixed(1)}deg)`
    }
    if (v >= 1) { setState('open'); holdScroll(false); document.documentElement.classList.add('opened'); setTimeout(() => setState('gone'), calm ? 0 : 1300) }
  })
  if (state === 'gone') return null
  return (
    <div className={`loader is-${state}`} role="status" aria-label="Loading">
      <i className="flap flap-l lining" /><i className="flap flap-r lining" /><i className="flap flap-l wool" /><i className="flap flap-r wool" />
      <div className="loader-mid"><p>Hand Picked</p><div className="seam"><div ref={line} className="seam-line" /><svg ref={needle} className="needle" viewBox="0 0 92 10" aria-hidden><path d="M0 5C20 1.8 60 1.6 80 3.2C88 3.8 92 5 92 5S88 6.2 80 6.8C60 8.4 20 8.2 0 5Z" /><path className="eye" d="M8 5H20" /></svg></div></div>
    </div>
  )
}
