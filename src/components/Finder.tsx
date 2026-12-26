import { useId, useRef, useState, type FormEvent } from 'react'
import { useCatalog } from '../data/catalog'
import { WOMEN } from '../data/shop'
import { go } from '../lib/router'

/** Four stitched cells. The code comes straight off the video, so finding a piece takes four taps. */
export function Finder({ big, autoFocus }: { big?: boolean; autoFocus?: boolean }) {
  const { products, status } = useCatalog(), id = useId(), box = useRef<HTMLFormElement>(null), input = useRef<HTMLInputElement>(null)
  const [code, setCode] = useState(''), [say, setSay] = useState<{ text: string; women?: boolean } | null>(null), [here, setHere] = useState(false)
  const fail = (text: string, women = false) => { setSay({ text, women }); box.current?.animate?.([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], 320); input.current?.focus() }
  const look = (c: string) => {
    if (!c) return fail('Type the code from the video.')
    if (status === 'loading') return fail('Still opening the shop. Try again in a second.')
    if (products.some((p) => p.code === c)) { setSay(null); input.current?.blur(); return void go(`/p/${c}`) }
    if (c.length === 3) return fail(`${c} is a code from the women’s site.`, true)
    if (c.length === 4 && !products.length && status === 'ready') return fail('Nothing is listed yet. The first pieces are on their way.')
    fail(c.length < 4 ? 'Men’s codes have four numbers, like 3001.' : `No piece has the code ${c}. Check the video once more.`)
  }
  const type = (v: string) => { const c = v.replace(/\D/g, '').slice(0, 4); setCode(c); setSay(null); if (c.length === 4) look(c) }
  return (
    <form ref={box} className={`finder ${big ? 'finder-big' : ''}`} onSubmit={(e: FormEvent) => { e.preventDefault(); look(code) }} noValidate>
      <label htmlFor={id}>Code from the video</label>
      <span className="finder-row">
        <span className={`cells ${here ? 'is-here' : ''}`}>
          <input ref={input} id={id} value={code} onChange={(e) => type(e.target.value)} onFocus={() => setHere(true)} onBlur={() => setHere(false)} inputMode="numeric" autoComplete="off" enterKeyHint="search" maxLength={4} autoFocus={autoFocus} aria-describedby={id + 's'} />
          {[0, 1, 2, 3].map((i) => <i key={i} className={`cell ${here && i === Math.min(3, code.length) ? 'is-next' : ''}`} aria-hidden>{code[i] ? <b key={code[i]}>{code[i]}</b> : <em>{'3001'[i]}</em>}</i>)}
        </span>
        <button className="finder-go" type="submit">Find it</button>
      </span>
      <span className="finder-say" id={id + 's'} role="status">{say?.text}{say?.women && <> <a href={`${WOMEN}/p/${code}`}>Open it there</a></>}</span>
    </form>
  )
}
