import { useMemo, useState } from 'react'
import { rupees, type Product } from '../data/catalog'
import { OCCASIONS, type Category } from '../data/shop'
import { useSeen } from '../lib/motion'
import { Go } from '../lib/router'
import { Chalk } from './Label'
import { Swatch } from './Swatch'

// one thing on top, one under it, one on the legs, one to finish
const SLOTS: Category[][] = [['Jackets', 'Ethnic wear', 'Hoodies and knits'], ['Shirts', 'T-shirts'], ['Trousers', 'Jeans'], ['Shoes', 'Extras']]

/** Tell it where you're going and it deals you a whole look. */
export function Plan({ pieces }: { pieces: Product[] }) {
  const looks = useMemo(() => OCCASIONS.map((o) => {
    const fit = pieces.filter((p) => p.occasions.includes(o)), look = SLOTS.flatMap((s) => fit.find((p) => s.includes(p.category)) ?? [])
    return { o, look: [...look, ...fit.filter((p) => !look.includes(p))].slice(0, 4) }
  }).filter((l) => l.look.length > 1), [pieces])
  const [pick, setPick] = useState(0), ref = useSeen<HTMLElement>(0.2), now = looks[Math.min(pick, looks.length - 1)]
  if (!now) return null
  return (
    <section className="plan paper joined" ref={ref}>
      <div className="plan-ask"><h2>What’s the plan?</h2>
        <div className="plan-list" role="group" aria-label="Pick an occasion">{looks.map((l, i) => <button key={l.o} type="button" aria-pressed={l === now} onClick={() => setPick(i)}>{l.o}<Chalk /></button>)}</div>
        <p className="plan-sum" aria-live="polite">All {now.look.length} pieces come to {rupees(now.look.reduce((a, p) => a + p.price, 0))}. <Go to={`/picks?for=${encodeURIComponent(now.o)}`}>More for {now.o.toLowerCase()}<Chalk /></Go></p>
      </div>
      <div className="plan-look" key={now.o} data-n={now.look.length}>{now.look.map((p, i) => <div className="dealt" key={p.code} style={{ '--i': i } as React.CSSProperties}><Swatch piece={p} /></div>)}</div>
    </section>
  )
}
