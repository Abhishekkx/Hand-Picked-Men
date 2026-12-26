import { useRef, useState } from 'react'
import { rupees, type Product } from '../data/catalog'
import { calm, clamp, jump, through, useFrame } from '../lib/motion'
import { Go } from '../lib/router'
import { LabelLink } from './Label'
import { Save } from './Swatch'

/** A tailor's swatch bunch: cards on one rivet, thrown over the top one at a time as you scroll. */
export function Bunch({ pieces }: { pieces: Product[] }) {
  const box = useRef<HTMLElement>(null), stack = useRef<HTMLDivElement>(null), at = useRef(0), [now, setNow] = useState(0), n = pieces.length
  useFrame((f) => {
    const r = box.current?.getBoundingClientRect()
    if (calm || !r || r.bottom < 0 || r.top > f.vh) return
    // each card rests for a moment before it goes over
    const p = through(r, f.vh) * (n - 1), whole = Math.min(n - 2, Math.floor(p)), part = clamp((p - whole - 0.22) / 0.56), goal = n > 1 ? whole + part * part * (3 - 2 * part) : 0
    at.current += (goal - at.current) * Math.min(1, f.dt * 11)
    const a = at.current
    for (let i = 0; i < n; i++) {
      const c = stack.current!.children[i] as HTMLElement, k = a - i
      const show = k < 0.985 && k > -5
      c.style.visibility = show ? 'visible' : 'hidden'
      if (!show) continue
      const under = Math.max(0, -k), over = Math.max(0, k)
      c.style.transform = over > 0
        ? `rotateX(${(over * 172).toFixed(2)}deg) rotateZ(${(over * -3).toFixed(2)}deg)`
        : `rotateZ(${(under * (i % 2 ? 2.3 : -1.9)).toFixed(2)}deg) translateY(${(under * 5).toFixed(1)}px) scale(${(1 - under * 0.012).toFixed(4)})`
      ;(c.firstElementChild as HTMLElement).style.setProperty('--dim', (under > 0 ? Math.min(0.42, under * 0.2) : over * 0.5).toFixed(3))
    }
    const top = clamp(Math.round(a), 0, n - 1)
    if (top !== now) setNow(top)
  })
  const show = (i: number) => { const r = box.current!.getBoundingClientRect(); jump(r.top + scrollY + ((r.height - innerHeight) * i) / Math.max(1, n - 1)) }
  const p = pieces[Math.min(now, n - 1)]
  if (!p) return null
  return (
    <section className="bunch paper joined" id="latest" ref={box} style={{ '--n': n } as React.CSSProperties} aria-label="Latest picks">
      <div className="bunch-view">
        <h2>Fresh off the table</h2>
        <div className="bunch-stack">
          <div className="bunch-cards" ref={stack}>
            {pieces.map((q, i) => (
              <div className="leaf" key={q.code} style={{ zIndex: n - i }} data-piece>
                <Go to={`/p/${q.code}`} morph className="leaf-in" onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) show(i) }} aria-label={`${q.name}, ${rupees(q.price)}`}>
                  <span className={`leaf-face pinked g-${q.ground}`} data-art><img className={q.fit === 'photo' ? 'is-photo' : 'is-cut'} src={q.image} alt="" width={800} height={1000} loading={i < 2 ? 'eager' : 'lazy'} decoding="async" draggable={false} /></span>
                  <span className="leaf-back pinked lining" aria-hidden />
                </Go>
              </div>))}
          </div>
          <i className="rivet" aria-hidden />
        </div>
        <div className="bunch-say" key={p.code}>
          <p className="bunch-code"><span className="sr">Code </span>{p.code}</p>
          <h3>{p.name}</h3>
          <p className="bunch-note">{p.note}</p>
          <p className="bunch-price">{rupees(p.price)} <span>at {p.store}</span></p>
          <div className="bunch-act"><LabelLink to={`/p/${p.code}`} tone="cloth">See this piece</LabelLink><Save piece={p} label /></div>
        </div>
      </div>
    </section>
  )
}
