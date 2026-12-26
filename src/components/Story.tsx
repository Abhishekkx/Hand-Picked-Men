import { useEffect, useRef, useState } from 'react'
import type { Stage } from '../cloth/stage'
import { calm, clamp, ease, fine, jump, span, through, useFrame } from '../lib/motion'
import { Finder } from './Finder'
import { LabelButton, LabelLink } from './Label'

const arrived = () => { document.documentElement.dataset.stage = '1'; dispatchEvent(new Event('stage-ready')) }

/** The opening: loose cloth is pressed flat, chalked, cut, and sewn into a jacket as you scroll. */
export function Story() {
  const box = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), head = useRef<HTMLHeadingElement>(null), stage = useRef<Stage | null>(null)
  const run = useRef({ t: 0, x: 0.1, y: 0.25, on: true, step: 0 }), [flat, setFlat] = useState(calm), [step, setStep] = useState(0)
  useEffect(() => {
    if (flat) { arrived(); return () => { delete document.documentElement.dataset.stage } }
    let dead = false
    const c = canvas.current!, small = innerWidth < 760
    const size = () => { if (c.clientWidth) stage.current?.size(c.clientWidth, c.clientHeight) }
    import('../cloth/stage').then((m) => m.openStage(c, small)).then((s) => {
      if (dead) return s.end()
      stage.current = s; size()
      s.draw({ t: 0.75, dt: 0, time: 0, x: 0, y: 0 }) // the jacket once, behind the loader, so it never stutters when it first appears
      requestAnimationFrame(() => requestAnimationFrame(arrived))
    }).catch(() => { if (!dead) setFlat(true) })
    const ro = new ResizeObserver(size), io = new IntersectionObserver(([e]) => { run.current.on = e.isIntersecting })
    const lost = (e: Event) => { e.preventDefault(); setFlat(true) }
    const aim = (e: PointerEvent) => { if (e.pointerType === 'mouse') { run.current.x = (e.clientX / innerWidth) * 2 - 1; run.current.y = 1 - (e.clientY / innerHeight) * 2 } }
    ro.observe(c); io.observe(box.current!); c.addEventListener('webglcontextlost', lost); addEventListener('pointermove', aim, { passive: true })
    return () => { dead = true; ro.disconnect(); io.disconnect(); c.removeEventListener('webglcontextlost', lost); removeEventListener('pointermove', aim); stage.current?.end(); stage.current = null; delete document.documentElement.dataset.stage }
  }, [flat])
  useFrame((f) => {
    const s = run.current
    if (flat || !s.on || !box.current) return
    const p = clamp(through(box.current.getBoundingClientRect(), f.vh) / 0.94)
    s.t += (p - s.t) * Math.min(1, f.dt * 7)
    if (Math.abs(p - s.t) < 0.0002) s.t = p
    if (!fine) { s.x = Math.sin(f.time * 0.35) * 0.55; s.y = Math.cos(f.time * 0.27) * 0.4 } // no pointer on a phone, so the lamp swings by itself
    stage.current?.draw({ t: s.t, dt: f.dt, time: f.time, x: s.x, y: s.y })
    const out = ease(span(s.t, 0.02, 0.16)), h = head.current!
    for (let i = 0; i < 3; i++) { const l = h.children[i] as HTMLElement; l.style.transform = `translate3d(${(out * (i % 2 ? 26 : -26) * (1 + i * 0.3)).toFixed(2)}vw,0,0)`; l.style.opacity = String(1 - out) }
    const now = s.t < 0.09 ? 0 : s.t < 0.19 ? -1 : s.t < 0.455 ? 1 : s.t < 0.49 ? -1 : s.t < 0.74 ? 2 : s.t < 0.82 ? -1 : 3
    if (now !== s.step) { s.step = now; setStep(now) }
  })
  const down = () => { const e = document.getElementById('latest'); if (e) jump(e.getBoundingClientRect().top + scrollY, true) }
  return (
    <section className={`story ${flat ? 'is-flat' : ''}`} ref={box} data-step={step}>
      <div className="story-view">
        {flat ? <><i className="story-wool" aria-hidden /><img className="story-still" src="/cloth/jacket-still.webp" alt="" width={800} height={1000} /></> : <canvas ref={canvas} aria-hidden />}
        <h1 ref={head} aria-label="Hand Picked for a man like you"><span aria-hidden>Hand Picked</span><span aria-hidden>for a man</span><span aria-hidden>like you</span></h1>
        <div className="story-start" inert={step !== 0 && !flat}><Finder /><LabelButton onClick={down}>See the latest picks</LabelButton></div>
        <div className="beat" data-n={1}><h2>First, mark what’s good.</h2><p>We go through what’s new at Myntra, Ajio and Flipkart, and chalk the few that deserve a second look.</p></div>
        <div className="beat" data-n={2}><h2>Then cut everything else.</h2><p>Thin fabric, loud logos, silly prices. All of it goes.</p></div>
        <div className="beat" data-n={3} inert={step !== 3 && !flat}><h2>What’s left is worth wearing.</h2><p>Every piece has a four-number code. See it in a video, type it here, buy it from the store.</p><LabelLink to="/picks" tone="silk">See all picks</LabelLink></div>
      </div>
    </section>
  )
}
