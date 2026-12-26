import Lenis from 'lenis'
import { useEffect, useRef, type RefObject } from 'react'

export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
export const fine = matchMedia('(hover: hover) and (pointer: fine)').matches
export interface Frame { time: number; dt: number; y: number; v: number; vw: number; vh: number }
type Sub = (f: Frame) => void

const subs = new Set<Sub>(), frame: Frame = { time: 0, dt: 0.016, y: 0, v: 0, vw: innerWidth, vh: innerHeight }
let lenis: Lenis | null = null, last = 0, lastY = 0
/** One loop drives everything on the page, so nothing competes for frames. */
function tick(ms: number) {
  requestAnimationFrame(tick)
  const dt = Math.min(0.05, (ms - last) / 1000 || 0.016)
  last = ms
  lenis?.raf(ms)
  frame.time = ms / 1000; frame.dt = dt; frame.y = scrollY
  frame.v += ((frame.y - lastY) / dt - frame.v) * Math.min(1, dt * 12)
  lastY = frame.y
  subs.forEach((f) => f(frame))
}
export function startMotion() {
  history.scrollRestoration = 'manual'
  if (!calm && fine) lenis = new Lenis({ lerp: 0.12 })
  const size = () => { frame.vw = document.documentElement.clientWidth; frame.vh = innerHeight }
  addEventListener('resize', size); size()
  requestAnimationFrame(tick)
}
export function jump(y: number, smooth = false) {
  if (lenis) lenis.scrollTo(y, { immediate: !smooth, force: true }); else scrollTo({ top: y, behavior: smooth && !calm ? 'smooth' : 'instant' })
  if (!smooth) { lastY = y; frame.v = 0 }
}
let holds = 0
export const holdScroll = (on: boolean) => {
  holds = Math.max(0, holds + (on ? 1 : -1))
  document.documentElement.classList.toggle('held', holds > 0)
  if (holds) lenis?.stop(); else lenis?.start()
}
export function useFrame(cb: Sub) {
  const ref = useRef(cb)
  ref.current = cb
  useEffect(() => { const f: Sub = (x) => ref.current(x); subs.add(f); return () => void subs.delete(f) }, [])
}
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const span = (v: number, a: number, b: number) => clamp((v - a) / (b - a))
export const ease = (t: number) => t * t * (3 - 2 * t)
/** 0 when a tall section's top reaches the top of the screen, 1 when its bottom reaches the bottom. */
export const through = (r: DOMRect, vh: number) => clamp(-r.top / Math.max(1, r.height - vh))
/** Adds .in the first time an element is seen. */
export function useSeen<T extends HTMLElement>(at = 0.25): RefObject<T | null> {
  const ref = useRef<T>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { el.classList.add('in'); io.disconnect() } }, { threshold: at })
    io.observe(el)
    return () => io.disconnect()
  }, [at])
  return ref
}
