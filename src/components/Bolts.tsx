import { useRef } from 'react'
import type { Product } from '../data/catalog'
import { CATEGORIES, CLOTH } from '../data/shop'
import { calm, clamp, ease, useFrame } from '../lib/motion'
import { Go } from '../lib/router'

/** Every kind of clothing is a bolt of its own cloth on the shelf. They roll in as you arrive and pull out when touched. */
export function Bolts({ pieces }: { pieces: Product[] }) {
  const el = useRef<HTMLElement>(null), list = CATEGORIES.map((c) => ({ c, all: pieces.filter((p) => p.category === c) })).filter((x) => x.all.length)
  useFrame((f) => {
    const s = el.current
    if (calm || !s) return
    const r = s.getBoundingClientRect()
    if (r.bottom < -80 || r.top > f.vh + 80) return
    const rows = s.querySelectorAll<HTMLElement>('.bolt-move'), h = r.height / Math.max(1, rows.length)
    rows.forEach((b, i) => { const k = 1 - ease(clamp((f.vh - (r.top + i * h)) / (f.vh * 0.24))); b.style.transform = `translate3d(${((i % 2 ? 1 : -1) * k * 46).toFixed(2)}%,0,0)` })
  })
  return (
    <section className="bolts joined" ref={el} aria-label="Shop by type">
      <ul>
        {list.map(({ c, all }) => (
          <li key={c}><div className="bolt-move">
            <Go to={`/picks?type=${encodeURIComponent(c)}`} className={`bolt ${CLOTH[c].pale ? 'is-pale' : ''}`}>
              <i className="bolt-cloth" style={{ backgroundImage: `url(/cloth/${CLOTH[c].tile}.webp)` }} aria-hidden /><i className="bolt-end" aria-hidden />
              <span className="bolt-name">{c}</span><span className="bolt-count">{all.length} {all.length === 1 ? 'pick' : 'picks'}</span>
              <span className="bolt-peek" aria-hidden>{all.slice(0, 3).map((p) => <img key={p.code} className={p.fit === 'photo' ? 'is-photo' : ''} src={p.thumb} alt="" width={400} height={500} loading="lazy" decoding="async" draggable={false} />)}</span>
            </Go>
          </div></li>))}
      </ul>
    </section>
  )
}
