import { Camera, Mesh, Plane, Program, Renderer, Texture, Transform, type OGLRenderingContext } from 'ogl'
import { clamp, ease, span } from '../lib/motion'
import { CLOTH_F, CLOTH_V, PIECE_F, PIECE_V } from './shaders'
import pattern from './jacket.json'

// The jacket is drafted 800 x 1000. One scene unit is 100 of those.
const U = 100, CLOTH: [number, number] = [21, 13.2]
/** Where each piece lies on the uncut cloth: x, y, turn. */
const LAY: Record<string, [number, number, number]> = {
  back: [-6.1, -0.2, 0.02], frontL: [-2.55, 0.05, 0.05], frontR: [0.35, -0.05, -0.04], sleeveL: [3.0, 0.6, -0.1], sleeveR: [5.0, 0.35, 0.14],
  lapelL: [7.2, 2.3, 0.2], lapelR: [8.0, -0.9, -0.5], collar: [6.7, -3.3, 0.08], flapL: [3.0, -3.9, 0.15], flapR: [4.4, -4.0, -0.1], welt: [-0.9, -4.55, 0.1], square: [-2.6, -4.6, 0],
}
const lin = (h: string) => [1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2) as [number, number, number]
type V3 = [number, number, number]

/** Chalk lines in red, how far along the drawing each point comes in green, the shapes to cut in blue. */
function marks(w: number) {
  const c = document.createElement('canvas'), h = Math.round((w * CLOTH[1]) / CLOTH[0]), g = c.getContext('2d')!, k = w / CLOTH[0]
  c.width = w; c.height = h
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h)
  g.globalCompositeOperation = 'lighter'
  const ns = 'http://www.w3.org/2000/svg', probe = document.createElementNS(ns, 'path')
  const cut = pattern.filter((p) => LAY[p.id])
  cut.forEach((p, i) => {
    const [lx, ly, a] = LAY[p.id], [bx, by, bw, bh] = p.box, cx = bx + bw / 2, cy = by + bh / 2, cs = Math.cos(-a), sn = Math.sin(-a), z = k / U
    const at = (x: number, y: number) => { const dx = (x - cx) * z, dy = (y - cy) * z; return [w / 2 + lx * k + dx * cs - dy * sn, h / 2 - ly * k + dx * sn + dy * cs] }
    probe.setAttribute('d', p.d)
    const len = probe.getTotalLength(), n = Math.max(24, Math.round(len / 9)), pts = Array.from({ length: n + 1 }, (_, j) => { const q = probe.getPointAtLength((len * j) / n); return at(q.x, q.y) })
    const trace = () => { g.beginPath(); pts.forEach(([x, y], j) => (j ? g.lineTo(x, y) : g.moveTo(x, y))) }
    trace(); g.fillStyle = '#00f'; g.fill()
    trace(); g.strokeStyle = '#f00'; g.lineWidth = Math.max(1.6, w / 900); g.stroke()
    // seam allowance, notches and a grain line, as on a real pattern
    g.setLineDash([w / 190, w / 260]); g.lineWidth = Math.max(1, w / 1900); g.strokeStyle = '#a00'
    const gl = bh > 200 ? [at(cx, by + bh * 0.24), at(cx, by + bh * 0.78)] : []
    if (gl.length) { g.beginPath(); g.moveTo(gl[0][0], gl[0][1]); g.lineTo(gl[1][0], gl[1][1]); g.stroke() }
    g.setLineDash([])
    const from = (i / cut.length) * 0.62, to = from + 0.38
    g.globalCompositeOperation = 'source-over'
    const only = document.createElement('canvas').getContext('2d')!
    only.canvas.width = w; only.canvas.height = h; only.lineWidth = w / 150; only.lineCap = 'round'
    for (let j = 1; j < pts.length; j++) { only.strokeStyle = `rgb(0,${Math.round((from + ((to - from) * j) / n) * 255)},0)`; only.beginPath(); only.moveTo(...(pts[j - 1] as [number, number])); only.lineTo(...(pts[j] as [number, number])); only.stroke() }
    if (gl.length) { only.strokeStyle = `rgb(0,${Math.round(to * 255)},0)`; only.beginPath(); only.moveTo(gl[0][0], gl[0][1]); only.lineTo(gl[1][0], gl[1][1]); only.stroke() }
    g.globalCompositeOperation = 'lighter'
    g.drawImage(only.canvas, 0, 0)
  })
  return c
}

export interface Shot { /** 0 loose cloth, 1 finished jacket */ t: number; dt: number; time: number; x: number; y: number }
export interface Stage { draw(s: Shot): void; size(w: number, h: number): void; end(): void }

export async function openStage(canvas: HTMLCanvasElement, small: boolean): Promise<Stage> {
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('no 3D here') // the page has a flat version
  const renderer = new Renderer({ canvas, webgl: 2, alpha: true, antialias: !small, premultipliedAlpha: true, powerPreference: 'high-performance', depth: false, dpr: 1 }), gl = renderer.gl as OGLRenderingContext
  if (!renderer.isWebgl2) throw new Error('no webgl2')
  gl.clearColor(0, 0, 0, 0)
  const img = new Image()
  img.src = small ? '/cloth/jacket-sm.jpg' : '/cloth/jacket.jpg'
  await img.decode()
  const aniso = Math.min(8, renderer.parameters.maxAnisotropy || 1), sheet = new Texture(gl, { image: img, flipY: false, generateMipmaps: true, minFilter: gl.LINEAR_MIPMAP_LINEAR, anisotropy: aniso })
  const mark = new Texture(gl, { image: marks(small ? 1024 : 2048), generateMipmaps: true, minFilter: gl.LINEAR_MIPMAP_LINEAR, anisotropy: aniso })
  const camera = new Camera(gl, { fov: 32, near: 0.5, far: 80 }), scene = new Transform()
  const light = { value: [-0.6, 0.6, 0.6] as V3 }, shared = { uLight: light, uYarnA: { value: lin('#16382e') }, uYarnB: { value: lin('#3f7461') }, uSilk: { value: lin('#e39a17') } }

  const cu = { ...shared, tMarks: { value: mark }, uTime: { value: 0 }, uDrape: { value: 1 }, uPoke: { value: [9, 9] as [number, number] }, uChalk: { value: 0 }, uCut: { value: 0 }, uFade: { value: 1 } }
  const clothProgram = new Program(gl, { vertex: CLOTH_V, fragment: CLOTH_F, uniforms: cu, transparent: true, depthTest: false, depthWrite: false, cullFace: false as never })
  clothProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const cloth = new Mesh(gl, { geometry: new Plane(gl, { width: CLOTH[0], height: CLOTH[1], widthSegments: small ? 84 : 150, heightSegments: small ? 54 : 94 }), program: clothProgram })
  cloth.renderOrder = 0; cloth.frustumCulled = false; cloth.setParent(scene)

  const suit = new Transform()
  suit.setParent(scene)
  const pu = { ...shared, tSheet: { value: sheet }, uUv: { value: [0, 0, 1, 1] }, uBox: { value: [0, 0, 1, 1] }, uCurve: { value: [0, 0, 0] }, uLay: { value: [0, 0, 0, 0] }, uPuff: { value: 0 }, uShadow: { value: 0 }, uAlpha: { value: 0 }, uEdge: { value: 1 }, uHorn: { value: 0 }, uMid: { value: [0, 0, 1, 1] } }
  const pieceProgram = new Program(gl, { vertex: PIECE_V, fragment: PIECE_F, uniforms: pu, transparent: true, depthTest: false, depthWrite: false, cullFace: false as never })
  pieceProgram.setBlendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  const grid = new Plane(gl, { widthSegments: 18, heightSegments: 26 }), n = pattern.length
  const pieces = pattern.map((p, i) => {
    const [bx, by, bw, bh] = p.box, box = [(bx + bw / 2 - 400) / U, (520 - by - bh / 2) / U, bw / U, bh / U], horn = !LAY[p.id], lay = LAY[p.id] ?? [box[0], box[1], 0], arm = /sleeve/.test(p.id), side = /L$/.test(p.id) ? -1 : 1
    // the body wraps round a chest, each sleeve round an arm
    const turned = p.id === 'back' || p.id === 'square', curve: V3 = arm ? [side * 2.42, 0.5, 0.1] : p.id === 'back' ? [0, -0.05, 0.45] : p.id === 'square' ? [0, 0, -0.42] : [0, 0.17, 0.34 + i * 0.012]
    const state = { x: 0, y: 0, z: 0, puff: 0, alpha: 0, lift: 0, edge: 1 }
    const make = (shadow: boolean) => {
      const m = new Mesh(gl, { geometry: grid, program: pieceProgram })
      m.renderOrder = 1 + i * 2 + (shadow ? 0 : 1); m.frustumCulled = false; m.setParent(suit)
      m.onBeforeRender(() => { pu.uUv.value = p.uv; pu.uBox.value = box; pu.uCurve.value = curve; pu.uLay.value = [lay[0], lay[1], lay[2], 0]; pu.uPuff.value = state.puff; pu.uShadow.value = shadow ? 0.001 + state.lift : 0; pu.uAlpha.value = shadow ? state.alpha * clamp(1 - state.lift * 1.3) : state.alpha; pu.uEdge.value = state.edge; pu.uHorn.value = horn ? 1 : 0; pu.uMid.value = [p.uv[0] + p.uv[2] / 2, p.uv[1] + p.uv[3] / 2, p.uv[2], p.uv[3]] })
      return m
    }
    return { id: p.id, horn, i, box, lay, state, meshes: [make(true), make(false)], side, spin: turned ? 1 : i % 2 ? 2 : -2 }
  })
  let wide = true, aim = { x: 0, y: 0 }, W = 1, H = 1, scale = small ? 1 : 1, slow = 0, seen = 0
  const top = Math.min(devicePixelRatio || 1, small ? 1.6 : 1.75)
  const fit = () => { renderer.dpr = top * scale; renderer.setSize(W, H); canvas.style.width = canvas.style.height = '' ; camera.perspective({ aspect: W / H }) }
  return {
    size(w, h) { W = w; H = h; wide = w / h > 1; fit() },
    draw({ t, dt, time, x, y }) {
      // a slow machine gets fewer pixels rather than fewer frames
      if (++seen > 40) { slow += ((dt > 0.024 ? 1 : 0) - slow) * 0.03; if (slow > 0.55 && scale > 0.5) { scale -= 0.15; slow = 0; seen = 0; fit() } }
      aim.x += (x - aim.x) * Math.min(1, dt * 4); aim.y += (y - aim.y) * Math.min(1, dt * 4)
      const flat = ease(span(t, 0.02, 0.2)), draw = span(t, 0.16, 0.45), cut = span(t, 0.46, 0.5), fall = span(t, 0.49, 0.72), done = ease(span(t, 0.8, 1))
      light.value = [-0.55 + aim.x * 0.75, 0.55 + aim.y * 0.5, 0.5 + flat * 0.22 - ease(span(t, 0.6, 0.85)) * 0.3]
      const portrait = clamp(1.25 - W / H, 0, 0.8), near = wide ? 11.5 : 13, table = wide ? 25 : 34, far = near + (table - near) * ease(span(t, 0.03, 0.24)), close = (wide ? 19.5 : 23.2 + portrait * 3)
      const dist = far + (close - far) * ease(span(t, 0.52, 0.82)), tilt = (1 - flat) * 0.34 + Math.sin(ease(span(t, 0.2, 0.5)) * Math.PI) * 0.3
      camera.position.set(aim.x * 0.5, -dist * Math.sin(tilt) + aim.y * 0.3, dist * Math.cos(tilt)); camera.lookAt([0, 0, 0])
      cu.uTime.value = time; cu.uDrape.value = 1 - flat + fall * 1.4; cu.uChalk.value = draw * 1.05; cu.uCut.value = cut
      cu.uPoke.value = [aim.x * 6, aim.y * 3.6]
      const drop = fall * fall
      cloth.visible = fall < 1; cloth.position.set(0, -drop * 13, -drop * 7); cloth.rotation.x = -drop * 0.8; cu.uFade.value = 1 - ease(span(t, 0.6, 0.72))
      suit.visible = cut > 0
      const go = ease(span(t, 0.54, 0.86)), breathe = Math.sin(time * 0.7) * 0.03
      suit.position.set(wide ? 3.5 * go * Math.min(1, W / H / 1.7) : 0, wide ? 0 : 2.1 * go, 0)
      suit.rotation.y = go * (-0.42 + done * 0.3 + aim.x * 0.34 + breathe); suit.rotation.x = go * (-aim.y * 0.12)
      for (const p of pieces) {
        if (p.horn) {
          // buttons drop on last
          const k = span(t, 0.87 + (p.id === 'btnB' ? 0.045 : 0), 0.94 + (p.id === 'btnB' ? 0.045 : 0)), s = p.state
          s.alpha = ease(clamp(k * 3)); s.puff = 1; s.edge = 0; s.lift = (1 - k) * 0.7
          for (const m of p.meshes) { m.position.set(p.box[0], p.box[1], (1 - ease(k)) * 5); m.rotation.z = (1 - k) * 5; m.scale.set(1.15) }
          continue
        }
        const a = 0.52 + (p.i / n) * 0.16, k = span(t, a, a + 0.17), e = ease(k), up = Math.sin(k * Math.PI), s = p.state, first = span(t, 0.46, 0.53)
        const z = first * 0.18 * (1 - e) + up * (2.2 + (p.i % 3) * 0.7)
        s.alpha = cut > 0 ? 1 : 0; s.puff = e; s.lift = clamp(up * 1.6); s.edge = 1 - e
        for (const m of p.meshes) {
          m.position.set(p.lay[0] + (p.box[0] - p.lay[0]) * e, p.lay[1] + (p.box[1] - p.lay[1]) * e + up * p.side * 0.5, z)
          m.rotation.z = p.lay[2] * (1 - e); m.rotation.y = p.spin * e * Math.PI; m.scale.set(1 - first * (1 - e) * 0.012)
        }
      }
      renderer.render({ scene, camera, sort: true, frustumCull: false })
    },
    end() { gl.getExtension('WEBGL_lose_context')?.loseContext() },
  }
}
