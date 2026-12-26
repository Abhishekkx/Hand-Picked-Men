import { useSyncExternalStore, type AnchorHTMLAttributes, type MouseEvent } from 'react'
import { flushSync } from 'react-dom'
import { calm, jump } from './motion'

// A handful of pages needs very little router, and owning it lets the cloth sweep
// and the swatch morph wrap the exact moment the page changes.
const subs = new Set<() => void>()
const snap = () => location.pathname + location.search
export const useUrl = () => new URL(useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), snap), location.origin)
const emit = () => flushSync(() => subs.forEach((f) => f()))

const spot = () => 'y:' + (history.state?.id ?? 'first')
const keep = () => { try { sessionStorage.setItem(spot(), String(scrollY)) } catch { /* private mode */ } }
addEventListener('popstate', () => {
  emit()
  const y = Number(sessionStorage.getItem(spot()) ?? 0)
  requestAnimationFrame(() => jump(y))
})
addEventListener('scrollend', keep)

function swap(to: string) {
  keep()
  history.pushState({ id: String(Math.random()) }, '', to)
  emit()
  jump(0)
  document.getElementById('main')?.focus({ preventScroll: true })
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
/** The home page is worth waiting for: its cloth has to be on the table before the sweep lifts. */
const settled = () => new Promise<void>((r) => { if (location.pathname !== '/' || document.documentElement.dataset.stage) r(); else addEventListener('stage-ready', () => r(), { once: true }) })

let busy = false
export async function go(to: string, art?: HTMLElement | null) {
  if (busy) return
  if (to === snap()) return jump(0, true)
  if (calm) return swap(to)
  busy = true
  try {
    if (art && document.startViewTransition) {
      document.querySelectorAll<HTMLElement>('[data-art]').forEach((e) => (e.style.viewTransitionName = ''))
      art.style.viewTransitionName = 'pick'
      await document.startViewTransition(() => { art.style.viewTransitionName = ''; swap(to) }).finished.catch(() => {})
      return
    }
    const sweep = document.getElementById('sweep')!
    sweep.dataset.state = 'cover'
    await wait(560)
    swap(to)
    await wait(60)
    await Promise.race([settled(), wait(2500)])
    sweep.dataset.state = 'lift'
    await wait(640)
    sweep.dataset.state = 'rest'
  } finally { busy = false }
}

/** Change only the query. The swatches shuffle to their new places. */
export function setQuery(q: Record<string, string>) {
  const p = new URLSearchParams(location.search)
  for (const [k, v] of Object.entries(q)) v ? p.set(k, v) : p.delete(k)
  const s = p.toString(), run = () => { history.replaceState(history.state, '', location.pathname + (s ? '?' + s : '')); emit() }
  if (!calm && document.startViewTransition) { document.documentElement.classList.add('shuffle'); void document.startViewTransition(run).finished.catch(() => {}).finally(() => document.documentElement.classList.remove('shuffle')) } else run()
}

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string; morph?: boolean }
export function Go({ to, morph, onClick, ...rest }: Props) {
  const click = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    void go(to, morph ? e.currentTarget.closest('[data-piece]')?.querySelector<HTMLElement>('[data-art]') : null)
  }
  return <a href={to} onClick={click} {...rest} />
}
