import { useRef, type PointerEvent } from 'react'
import { rupees, type Product } from '../data/catalog'
import { calm, fine } from '../lib/motion'
import { Go } from '../lib/router'
import { toggleSaved, useSaved } from '../lib/saved'

/** Saving a piece puts a stitch through it. */
export function Save({ piece: p, label }: { piece: Product; label?: boolean }) {
  const on = useSaved().includes(p.code)
  return (
    <button type="button" className={`save ${label ? 'save-word' : ''}`} aria-pressed={on} aria-label={label ? undefined : `${on ? 'Remove' : 'Save'} ${p.name}`} onClick={() => toggleSaved(p.code)}>
      <svg viewBox="0 0 32 32" aria-hidden><path className="save-tick" pathLength={1} d="M5 17.5L12.5 25L27 7" /><path className="save-dash" d="M5 17.5L12.5 25L27 7" /></svg>
      {label && (on ? 'Saved' : 'Save it')}
    </button>
  )
}

/** A swatch is two layers of cloth pinned at the top. The front one lifts under the pointer and shows the lining. */
export function Swatch({ piece: p, eager, names }: { piece: Product; eager?: boolean; names?: boolean }) {
  const el = useRef<HTMLElement>(null)
  const move = (e: PointerEvent<HTMLElement>) => {
    if (calm || !fine) return
    const r = e.currentTarget.getBoundingClientRect(), s = el.current!.style
    s.setProperty('--x', ((e.clientX - r.left) / r.width - 0.5).toFixed(3)); s.setProperty('--y', ((e.clientY - r.top) / r.height).toFixed(3))
  }
  return (
    <article className="swatch" data-piece ref={el} style={names ? { viewTransitionName: `s${p.code}` } : undefined}>
      <Go to={`/p/${p.code}`} morph className="swatch-link" onPointerMove={move}>
        <span className="swatch-stack">
          <i className="swatch-shade pinked" aria-hidden /><i className="swatch-lining pinked" aria-hidden />
          <span className={`swatch-front pinked g-${p.ground}`} data-art>
            <img className={p.fit === 'photo' ? 'is-photo' : 'is-cut'} src={p.thumb} alt="" width={400} height={500} loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} />
          </span>
          <i className="swatch-pin" aria-hidden />
          <span className="ticket" aria-label={`Code ${p.code}`}>{p.code}</span>
        </span>
        <span className="swatch-name">{p.name}</span>
        <span className="swatch-price">{rupees(p.price)}</span>
      </Go>
      <Save piece={p} />
    </article>
  )
}
