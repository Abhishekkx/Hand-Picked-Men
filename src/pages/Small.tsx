import { Finder } from '../components/Finder'
import { Footer } from '../components/Footer'
import { LabelLink } from '../components/Label'
import { Swatch } from '../components/Swatch'
import { rupees, useCatalog } from '../data/catalog'
import { fine, useSeen } from '../lib/motion'
import { useSaved } from '../lib/saved'
import { Blank, Trouble } from './Trouble'

export function Find() {
  const { products } = useCatalog()
  return (
    <div className="page find"><i className="find-wool" aria-hidden />
      <div className="find-in"><h1>Type the code from the video</h1><Finder big autoFocus={fine} /></div>
      {products.length > 0 && <section className="find-new"><h2>Newest pieces</h2><div className="grid">{products.slice(0, 4).map((p) => <Swatch key={p.code} piece={p} />)}</div></section>}
      <Footer finder={false} />
    </div>
  )
}

export function Saved() {
  const { products, status } = useCatalog(), codes = useSaved(), list = codes.flatMap((c) => products.find((p) => p.code === c) ?? [])
  return (
    <div className="page paper picks">
      {status === 'error' ? <Trouble /> : status === 'ready' && !list.length
        ? <Blank title="Nothing put aside yet" act={<LabelLink to="/picks" tone="cloth">See all picks</LabelLink>}>Tap the stitched tick on any piece and it waits for you here, on this phone or computer.</Blank>
        : <><header className="picks-head"><h1>Put aside</h1><p>{list.length} {list.length === 1 ? 'piece' : 'pieces'}, {rupees(list.reduce((a, p) => a + p.price, 0))} in all</p></header><div className="grid">{list.map((p, i) => <Swatch key={p.code} piece={p} eager={i < 4} />)}</div></>}
      <Footer />
    </div>
  )
}

const STEPS = [
  ['We look at everything', 'New arrivals, bestsellers, whatever is suddenly on every reel. Most of it stays where it is.', 'M400 158C426 158 444 160 456 172C500 190 550 208 592 232C580 292 574 352 582 418C572 520 568 600 580 690C588 760 592 820 594 870C530 884 460 886 400 886C340 886 270 884 206 870C208 820 212 760 220 690C232 600 228 520 218 418C226 352 220 292 208 232C250 208 300 190 344 172C356 160 374 158 400 158Z'],
  ['We keep what earns it', 'A good shape, a fair price, and a colour you’ll wear more than once. If we wouldn’t wear it, it isn’t here.', 'M594 230C642 256 662 326 670 424C684 560 694 700 694 822C672 836 634 838 612 830C610 706 600 560 580 440C572 360 578 290 594 230Z'],
  ['You buy it from the store', 'Every piece opens at the shop that sells it. You pay them, they deliver it, and they handle returns.', 'M385 564C436 520 520 440 538 318L486 302L452 250C444 352 414 470 385 564Z'],
] as const
function Step({ s, i }: { s: (typeof STEPS)[number]; i: number }) {
  const ref = useSeen<HTMLLIElement>(0.45), box = ['180 130 440 780', '500 190 260 690', '340 220 240 370'][i]
  return <li ref={ref}><svg viewBox={box} aria-hidden><path pathLength={1} d={s[2]} /></svg><div><h2>{s[0]}</h2><p>{s[1]}</p></div></li>
}
export const How = () => (
  <div className="page how"><i className="find-wool" aria-hidden />
    <h1>Hundreds go on the table. A few get picked.</h1>
    <ol>{STEPS.map((s, i) => <Step key={s[0]} s={s} i={i} />)}</ol>
    <section className="money"><h2>How we make money</h2><div><p>Some links on this site are affiliate links. When you buy through one, the store pays us a small commission. You pay the same price either way.</p><p>Stores change prices and run out of sizes without telling us, so check the final price on their page before you pay.</p><LabelLink to="/picks">See all picks</LabelLink></div></section>
    <Footer />
  </div>
)
