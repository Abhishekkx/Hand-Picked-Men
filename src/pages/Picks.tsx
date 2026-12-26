import { useEffect, useRef, useState } from 'react'
import { Footer } from '../components/Footer'
import { Chalk, LabelButton } from '../components/Label'
import { Swatch } from '../components/Swatch'
import { useCatalog, type Product } from '../data/catalog'
import { CATEGORIES, OCCASIONS } from '../data/shop'
import { holdScroll } from '../lib/motion'
import { setQuery, useUrl } from '../lib/router'
import { Blank, Opening, Trouble } from './Trouble'

const PRICES = [['', 'Any price'], ['1000', 'Under ₹1,000'], ['2000', 'Under ₹2,000'], ['3000', 'Under ₹3,000']] as const
const SORTS = [['', 'Newest first'], ['low', 'Lowest price first'], ['high', 'Highest price first']] as const
type Opt = readonly (readonly [string, string])[]

function Choice({ name, value, options, onPick }: { name: string; value: string; options: Opt; onPick: (v: string) => void }) {
  return <fieldset className="choice"><legend>{name}</legend>{options.map(([v, t]) => <label key={v}><input type="radio" name={name} checked={value === v} onChange={() => onPick(v)} /><span>{t}</span></label>)}</fieldset>
}

export function Picks() {
  const { products, status } = useCatalog(), q = useUrl().searchParams, type = q.get('type') ?? '', occ = q.get('for') ?? '', under = q.get('under') ?? '', sort = q.get('sort') ?? ''
  const [open, setOpen] = useState(false), sheet = useRef<HTMLDialogElement>(null), row = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const d = sheet.current!
    if (!open) return
    d.showModal(); holdScroll(true)
    return () => { holdScroll(false); d.close() }
  }, [open])
  useEffect(() => { const r = row.current, b = r?.querySelector<HTMLElement>('[aria-pressed=true]'); if (r && b) r.scrollTo({ left: b.offsetLeft - r.clientWidth / 2 + b.offsetWidth / 2, behavior: 'smooth' }) }, [type, status])
  const others = (p: Product) => (!occ || p.occasions.includes(occ as never)) && (!under || p.price < Number(under))
  const list = products.filter((p) => others(p) && (!type || p.category === type))
  if (sort) list.sort((a, b) => (sort === 'low' ? a.price - b.price : b.price - a.price))
  const kinds = CATEGORIES.filter((c) => products.some((p) => p.category === c)), fits = [occ, under, sort].filter(Boolean).length
  const clear = () => setQuery({ type: '', for: '', under: '', sort: '' })
  if (status === 'ready' && !products.length) return <div className="page paper picks"><Opening /><Footer /></div>
  return (
    <div className="page paper picks">
      <header className="picks-head"><h1>{type || 'All picks'}</h1><p role="status">{status === 'ready' ? `${list.length} ${list.length === 1 ? 'piece' : 'pieces'}${occ ? ` for ${occ.toLowerCase()}` : ''}${under ? ` under ₹${Number(under).toLocaleString('en-IN')}` : ''}` : ' '}</p></header>
      {status === 'error' ? <Trouble /> : <>
        <div className="picks-bar">
          <div className="kinds" ref={row} role="group" aria-label="Type">{['', ...kinds].map((c) => <button key={c} type="button" aria-pressed={type === c} onClick={() => setQuery({ type: c })}>{c || 'All'}<Chalk /></button>)}</div>
          <button type="button" className="fit" onClick={() => setOpen(true)} aria-haspopup="dialog"><svg viewBox="0 0 34 20" aria-hidden><path d="M1 5H33V15H1ZM6 5V10M11 5V8M16 5V10M21 5V8M26 5V10" /></svg>Narrow it down{fits > 0 && <b>{fits}</b>}</button>
        </div>
        {status === 'ready' && !list.length
          ? <Blank title="Nothing cut to those measurements" as="h2" act={<LabelButton tone="cloth" onClick={clear}>Clear every filter</LabelButton>}>Try a different occasion or a higher price.</Blank>
          : <div className="grid">{status === 'loading' ? Array.from({ length: 8 }, (_, i) => <i key={i} className="ghost" />) : list.map((p, i) => <Swatch key={p.code} piece={p} eager={i < 4} names={list.length <= 60} />)}</div>}
      </>}
      <dialog className="sheet" ref={sheet} aria-label="Narrow it down" onCancel={(e) => { e.preventDefault(); setOpen(false) }} onClick={(e) => { if (e.target === e.currentTarget) setOpen(false) }}>
        <div className="sheet-in">
          <Choice name="Wear it to" value={occ} options={[['', 'Anything'], ...OCCASIONS.map((o) => [o, o] as const)]} onPick={(v) => setQuery({ for: v })} />
          <Choice name="Price" value={under} options={PRICES} onPick={(v) => setQuery({ under: v })} />
          <Choice name="Order" value={sort} options={SORTS} onPick={(v) => setQuery({ sort: v })} />
          <div className="sheet-act"><LabelButton onClick={() => setOpen(false)}>Show {list.length} {list.length === 1 ? 'piece' : 'pieces'}</LabelButton>{fits > 0 && <button type="button" className="plain" onClick={() => setQuery({ for: '', under: '', sort: '' })}>Clear<Chalk /></button>}</div>
        </div>
      </dialog>
      <Footer />
    </div>
  )
}
