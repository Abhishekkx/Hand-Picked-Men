import { useRef, useState, type PointerEvent } from 'react'
import { Footer } from '../components/Footer'
import { Chalk, LabelButton, LabelOut } from '../components/Label'
import { Save, Swatch } from '../components/Swatch'
import { rupees, useCatalog, type Product } from '../data/catalog'
import { calm, fine, useFrame } from '../lib/motion'
import { Go } from '../lib/router'

/** A cutout lies on its cloth and leans towards the pointer. */
function Laid({ piece: p }: { piece: Product }) {
  const art = useRef<HTMLImageElement>(null), aim = useRef({ x: 0, y: 0 }), cur = useRef({ x: 0, y: 0 })
  useFrame((f) => {
    if (calm || !fine) return
    const c = cur.current, a = aim.current, k = Math.min(1, f.dt * 6)
    c.x += (a.x - c.x) * k; c.y += (a.y - c.y) * k
    art.current!.style.transform = `perspective(1400px) rotateY(${(c.x * 16).toFixed(2)}deg) rotateX(${(-c.y * 12).toFixed(2)}deg) translateZ(20px)`
  })
  const move = (e: PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); aim.current = { x: (e.clientX - r.left) / r.width - 0.5, y: (e.clientY - r.top) / r.height - 0.5 } }
  return <div className={`shot pinked g-${p.ground}`} data-art style={{ viewTransitionName: 'pick' }} onPointerMove={move} onPointerLeave={() => (aim.current = { x: 0, y: 0 })}><img ref={art} className="is-cut" src={p.image} alt={p.name} width={800} height={1000} draggable={false} /></div>
}

/** Every photo of a piece, whole. Swipe on a phone, or pick one from the strip. */
function Photos({ piece: p }: { piece: Product }) {
  const track = useRef<HTMLDivElement>(null), [at, setAt] = useState(0), shots = [p.image, ...(p.more ?? [])], many = shots.length > 1
  const see = () => { const t = track.current!; setAt(Math.round(t.scrollLeft / Math.max(1, (t.children[1] as HTMLElement)?.offsetLeft - (t.children[0] as HTMLElement).offsetLeft || t.clientWidth))) }
  const show = (i: number) => { const t = track.current!; t.scrollTo({ left: (t.children[i] as HTMLElement).offsetLeft - (t.children[0] as HTMLElement).offsetLeft, behavior: calm ? 'instant' : 'smooth' }) }
  return (
    <div className="photos">
      <div className="photos-track" ref={track} onScroll={see} tabIndex={many ? 0 : undefined} role={many ? 'group' : undefined} aria-label={many ? `${p.name}, ${shots.length} photos` : undefined}>
        {shots.map((src, i) => <div className={`shot pinked g-${p.ground}`} key={src} {...(i === 0 && { 'data-art': true, style: { viewTransitionName: 'pick' } })}><img className="is-photo" src={src} alt={i ? `${p.name}, photo ${i + 1}` : p.name} width={800} height={1000} fetchPriority={i ? 'low' : 'high'} draggable={false} /></div>)}
      </div>
      {many && <div className="photos-nav" role="group" aria-label="Photos">{shots.map((src, i) => <button key={src} type="button" aria-label={`Photo ${i + 1} of ${shots.length}`} aria-current={at === i || undefined} onClick={() => show(i)}><img src={src} alt="" width={400} height={500} fetchPriority="low" draggable={false} /></button>)}</div>}
    </div>
  )
}

export function Piece({ piece: p }: { piece: Product }) {
  const { products } = useCatalog(), [said, setSaid] = useState('')
  const share = async () => {
    const data = { title: p.name, url: `${location.origin}/p/${p.code}` }
    try { if (navigator.share) await navigator.share(data); else { await navigator.clipboard.writeText(data.url); setSaid('Link copied.') } } catch (e) { if ((e as Error).name !== 'AbortError') setSaid('Couldn’t copy. The link is in your address bar.') }
  }
  const kin = products.filter((o) => o.code !== p.code && o.category !== p.category && o.occasions.some((x) => p.occasions.includes(x))).slice(0, 4)
  return (
    <div className="page paper piece">
      <div className="piece-top">
        {p.fit === 'photo' || p.more?.length ? <Photos key={p.code} piece={p} /> : <Laid key={p.code} piece={p} />}
        <div className="facts">
          <p className="facts-code"><span className="sr">Code </span>{[...p.code].map((c, i) => <i key={i}>{c}</i>)}</p>
          <h1>{p.name}</h1>
          <p className="facts-note">{p.note}</p>
          <p className="facts-price">{rupees(p.price)}</p>
          <div className="facts-act">
            <div className="buy"><span className="buy-price">{rupees(p.price)}</span>{p.link ? <LabelOut href={p.link} tone="silk">Buy at {p.store}</LabelOut> : <LabelButton tone="silk" onClick={() => setSaid('The store link for this one isn’t ready yet. Check back soon.')}>Buy at {p.store}</LabelButton>}</div>
            <Save piece={p} label /><button className="plain" type="button" onClick={share}>Share<Chalk /></button>
          </div>
          <p className="facts-said" role="status">{said}</p>
          <dl className="care">
            <div><dt>Sold by</dt><dd>{p.store}</dd></div>
            {p.occasions.length > 0 && <div><dt>Wear it to</dt><dd>{p.occasions.map((o, i) => <span key={o}>{i > 0 && ', '}<Go to={`/picks?for=${encodeURIComponent(o)}`}>{o}</Go></span>)}</dd></div>}
            <div><dt>Sizes and returns</dt><dd>Chosen and handled at {p.store}</dd></div>
            <div><dt>Price</dt><dd>Checked when we listed it. {p.store} has the final one.</dd></div>
          </dl>
          <p className="facts-fine">We may earn a commission if you buy. It doesn’t change your price.</p>
        </div>
      </div>
      {kin.length > 0 && <section className="kin"><h2>Wear it with</h2><div className="grid">{kin.map((k) => <Swatch key={k.code} piece={k} />)}</div></section>}
      <Footer />
    </div>
  )
}
