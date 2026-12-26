import { useRef } from 'react'
import { useFrame } from '../lib/motion'
import { Go, useUrl } from '../lib/router'
import { useSaved } from '../lib/saved'
import { Chalk } from './Label'

export function Top() {
  const { pathname } = useUrl(), saved = useSaved().length, el = useRef<HTMLElement>(null), was = useRef({ y: 0, off: false })
  useFrame((f) => {
    // gone on the way down, back the moment you turn round
    const w = was.current, off = f.y > 140 && (f.v > 60 || (w.off && f.v > -60))
    if (off !== w.off) { w.off = off; el.current!.classList.toggle('is-off', off) }
  })
  const link = (to: string, text: string) => <Go to={to} aria-current={pathname === to ? 'page' : undefined}>{text}<Chalk /></Go>
  return (
    <header className="top" ref={el}>
      <a className="skip" href="#main">Skip to the page</a>
      <Go to="/" className="word" aria-label="Hand Picked, home">Hand Picked</Go>
      <nav aria-label="Main">{link('/picks', 'All picks')}{link('/how', 'How we pick')}{link('/find', 'Find a code')}{link('/saved', saved ? `Saved (${saved})` : 'Saved')}</nav>
    </header>
  )
}

const TABS = [
  ['/', 'Home', 'M4 21L10 6L16 11L22 6L28 21M10 6L7 27H25L22 6M16 11V27'],
  ['/picks', 'Picks', 'M7 8H25V27L22 24L19 27L16 24L13 27L10 24L7 27ZM16 4V11'],
  ['/find', 'Find', 'M5 11H27V21H5ZM12.3 11V21M19.7 11V21'],
  ['/saved', 'Saved', 'M5 17L12.5 25L27 7'],
] as const
const at = (p: string) => Math.max(0, p === '/' ? 0 : p.startsWith('/p') ? 1 : TABS.findIndex(([to]) => to === p))

/** On phones the way around is a tailor's tape. The marks rise under the page you are on. */
export function Tape() {
  const { pathname } = useUrl(), saved = useSaved().length, on = pathname === '/how' ? -9 : at(pathname), marks = 48
  if (/^\/p\//.test(pathname)) return null
  return (
    <nav className="tape" aria-label="Main">
      <span className="tape-marks" aria-hidden>{Array.from({ length: marks }, (_, i) => { const d = Math.abs((i + 0.5) / (marks / 4) - on - 0.5); return <i key={i} style={{ transform: `scaleY(${(i % 6 === 0 ? 0.62 : 0.36) + 0.62 * Math.exp(-d * d * 14)})` }} /> })}</span>
      {TABS.map(([to, name, d], i) => (
        <Go key={to} to={to} aria-current={i === on ? 'page' : undefined}><svg viewBox="0 0 32 32" aria-hidden><path d={d} /></svg>{name}{i === 3 && saved > 0 && <b className="tape-count">{saved}</b>}</Go>))}
    </nav>
  )
}
