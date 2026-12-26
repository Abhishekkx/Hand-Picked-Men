// Weaves the cloth textures and sews the pieces of the 3D jacket.
// The jacket is a stack of flat pattern pieces. Each piece gets a height field
// (soft edges, folds, seams, weave), and that height field is lit like cloth.
//   npm run bake              everything
//   npm run bake -- denim     one of them
import sharp from 'sharp'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Worker, isMainThread, workerData } from 'node:worker_threads'

const W = 800, H = 1000, CX = 400
const C = {
  bottle: '#234739', slate: '#66757e', sky: '#a7c2d6', sand: '#cdbb94', chalk: '#e4e4dc', tobacco: '#8b5b36', olive: '#5c613d', indigo: '#33486a', charcoal: '#41474d',
  ivory: '#ebe3d0', maroon: '#68182a', midnight: '#222f4c', rust: '#a8522e', tan: '#ba8b58', grey: '#a3a9ab', lining: '#e6a21d', gold: '#cfa049', horn: '#4a3324', ink: '#12201b', white: '#f0f0ea', black: '#24282a',
}
const rgb = (c) => { const h = (C[c] ?? c).slice(1); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) }
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const mod = (a, n) => ((a % n) + n) % n
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
// wraps every `p` cells when p is given, so a texture can repeat without a seam
const noise = (x, y, p = 0) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, w = (n) => (p ? mod(n, p) : n)
  const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10), v = yf * yf * yf * (yf * (yf * 6 - 15) + 10)
  const a = hash(w(xi), w(yi)), b = hash(w(xi + 1), w(yi)), c = hash(w(xi), w(yi + 1)), d = hash(w(xi + 1), w(yi + 1))
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1
}

/* ---------- cloths: each returns [height in px, mix towards the second yarn] ---------- */
const WEAVE = {
  herringbone: (x, y) => { const k = 32, d = mod(x, k * 2) < k ? x : -x, s = Math.sin(((y + d) * Math.PI) / 4), e = Math.abs(mod(x, k) - k / 2) > k / 2 - 1.2 ? 1 : 0; return [s * 0.42 - e * 0.5, 0.5 + s * 0.42] },
  twill: (x, y) => { const s = Math.sin(((x + y) * Math.PI) / 4); return [s * 0.32 + noise(x / 2, y / 20, 160) * 0.15, 0.45 + s * 0.3 + noise(x / 4, y / 40, 80) * 0.25] },
  oxford: (x, y) => { const c = (Math.floor(x / 4) + Math.floor(y / 4)) & 1; return [c * 0.24 + noise(x / 4, y / 4, 80) * 0.1, c * 0.62] },
  linen: (x, y) => { const a = noise(x / 2, y / 32, 160), b = noise(x / 32, y / 2, 160); return [(a + b) * 0.36, 0.45 + (a + b) * 0.45] },
  flannel: (x, y) => { const n = noise(x / 4, y / 4, 80) + noise(x / 2, y / 2, 160) * 0.7; return [n * 0.2, 0.45 + n * 0.4] },
  cord: (x) => { const s = Math.abs(Math.sin((x * Math.PI) / 10)); return [Math.sqrt(s) * 2.4, 1 - s] },
  knit: (x, y) => { const c = mod(x, 10) - 5, r = Math.sin(((y + Math.abs(c) * 1.5) * Math.PI) / 4); return [r * 0.5 + (1 - Math.abs(c) / 5) * 1.1, 0.5 - r * 0.25] },
  suede: (x, y) => { const n = noise(x / 40, y / 40, 8) + noise(x / 16, y / 16, 20) * 0.6; return [noise(x / 2, y / 2, 160) * 0.18, 0.45 + n * 0.5] },
  plain: (x, y) => [noise(x / 2, y / 2, 160) * 0.06, 0],
  pin: (x, y) => { const s = Math.sin(((x + y) * Math.PI) / 4), l = mod(x, 40) < 1.8 && mod(y, 8) < 5; return [s * 0.2, l ? 1 : 0.12 + s * 0.08] },
  // an ogee with a small flower in it, the way a wedding jacquard is woven
  jacquard: (x, y) => {
    const gx = 40, gy = 64, u = mod(x, gx * 2), v = mod(y + (Math.floor(x / gx) & 1) * gy, gy * 2), a = (mod(x, gx * 2) - gx) / gx, b = (mod(y, gy * 2) - gy) / gy
    const og = Math.abs(Math.abs(a) - (0.5 + 0.42 * Math.cos(b * Math.PI))), px = mod(x + gx, gx * 2) - gx, py = mod(y + gy, gy * 2) - gy, r = Math.hypot(px, py * 0.8), th = Math.atan2(py * 0.8, px)
    const on = og < 0.07 || r < 11 + 7 * Math.abs(Math.cos(th * 3)) - 2 ? 1 : 0
    return [on * 0.5 + (u + v) * 0, on]
  },
}
// tone: second yarn. shine: how glossy. sheen: how much the edges glow, as in velvet and wool.
const CLOTH = {
  wool: { weave: 'herringbone', sheen: 0.32, shine: 0.05 }, flannel: { weave: 'flannel', sheen: 0.3, shine: 0.03 }, oxford: { weave: 'oxford', sheen: 0.1, shine: 0.08 }, linen: { weave: 'linen', sheen: 0.12, shine: 0.04 },
  denim: { weave: 'twill', sheen: 0.1, shine: 0.05 }, cord: { weave: 'cord', sheen: 0.4, shine: 0.02 }, knit: { weave: 'knit', sheen: 0.26, shine: 0.02 }, suede: { weave: 'suede', sheen: 0.34, shine: 0.03 }, jersey: { weave: 'plain', sheen: 0.16, shine: 0.04 },
  velvet: { weave: 'plain', sheen: 0.95, shine: 0.02, deep: 0.55 }, nylon: { weave: 'plain', sheen: 0.12, shine: 0.55 }, silk: { weave: 'plain', sheen: 0.15, shine: 0.7 }, leather: { weave: 'suede', sheen: 0.08, shine: 0.62 }, brocade: { weave: 'jacquard', sheen: 0.18, shine: 0.3 }, pin: { weave: 'pin', sheen: 0.24, shine: 0.04 },
  metal: { weave: 'plain', sheen: 0.1, shine: 1.5 },
}

/* ---------- pattern drafting ---------- */
// right half of a symmetric shape, x measured from the middle
function sym(start, segs, cx = CX) {
  const P = [start], cub = segs.map((s) => {
    const p = P.at(-1), c = s.length === 2 ? [p[0] + (s[0] - p[0]) / 3, p[1] + (s[1] - p[1]) / 3, p[0] + ((s[0] - p[0]) * 2) / 3, p[1] + ((s[1] - p[1]) * 2) / 3, ...s] : s
    P.push([c[4], c[5]]); return c
  })
  let d = `M${cx + start[0]} ${start[1]}`
  for (const c of cub) d += `C${cx + c[0]} ${c[1]} ${cx + c[2]} ${c[3]} ${cx + c[4]} ${c[5]}`
  for (let i = cub.length - 1; i >= 0; i--) { const c = cub[i], e = P[i]; d += `C${cx - c[2]} ${c[3]} ${cx - c[0]} ${c[1]} ${cx - e[0]} ${e[1]}` }
  return d + 'Z'
}
const flip = (d) => { let isX = true; return d.replace(/([MCLQZ])|(-?\d+(?:\.\d+)?)/g, (m, c, n) => { if (c) { isX = true; return c } const o = isX ? String(2 * CX - Number(n)) : n; isX = !isX; return o }) }
const ell = (x, y, a, b = a) => `M${x - a} ${y}A${a} ${b} 0 1 0 ${x + a} ${y}A${a} ${b} 0 1 0 ${x - a} ${y}Z`

const F = {
  crumple: (amp, scale, seed = 1) => (x, y) => (noise(x / scale + seed, y / (scale * 1.7) + seed) + 0.5 * noise(x / (scale * 0.48) + seed * 3, y / (scale * 0.8))) * amp,
  // creases that fan out of one point and die away: armpits, elbows, knees, crotch
  drag: (px, py, count, amp, reach, seed = 1) => (x, y) => { const dx = x - px, dy = y - py, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx); return Math.sin(a * count + noise(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7 + r / 80) * 4.5) * (0.55 + 0.45 * noise(Math.cos(a) * 2.3 + seed * 5, Math.sin(a) * 2.3)) * amp * Math.exp(-((r / reach) ** 2)) * ss(16, 95, r) },
  fall: (count, amp, y0, y1, seed = 1) => (x, y) => Math.sin((x / W) * count * 6.283 + noise(x / 120 + seed, y / 300) * 3) * amp * ss(y0, y1, y),
  crease: (x0, y0, x1, y1, amp, w = 9) => (x, y) => { const t = clamp((y - y0) / (y1 - y0)), cx = x0 + (x1 - x0) * t; return y < y0 || y > y1 ? 0 : amp * Math.exp(-(((x - cx) / w) ** 2)) * ss(y0, y0 + 60, y) },
  tubes: (period, amp, off = 0) => (x, y) => Math.sqrt(Math.abs(Math.sin(((y + off + Math.abs(x - CX) * 0.05) * Math.PI) / period))) * amp,
  rib: (p, amp, vertical = true) => (x, y) => Math.sin(((vertical ? x : y) * 6.283) / p) * amp,
}

async function raster(inner, s = 1) { return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W * s}" height="${H * s}" viewBox="0 0 ${W} ${H}">${inner}</svg>`)).ensureAlpha().raw().toBuffer() }
function blur(src, w, h, r) {
  let a = Float32Array.from(src), b = new Float32Array(a.length)
  r = Math.max(1, Math.round(r)); const n = 2 * r + 1
  for (let k = 0; k < 3; k++) {
    for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = 0; x <= r; x++) s += a[o + x]; for (let x = 0; x < w; x++) { b[o + x] = s / n; s += (x + r + 1 < w ? a[o + x + r + 1] : 0) - (x - r >= 0 ? a[o + x - r] : 0) } }
    for (let x = 0; x < w; x++) { let s = 0; for (let y = 0; y <= r; y++) s += b[y * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / n; s += (y + r + 1 < h ? b[(y + r + 1) * w + x] : 0) - (y - r >= 0 ? b[(y - r) * w + x] : 0) } }
  }
  return a
}
async function alphaOf(p, s) {
  const attr = p.stroke ? `fill="none" stroke="#fff" stroke-width="${p.stroke}" stroke-linecap="${p.cap ?? 'round'}" stroke-linejoin="round"` : 'fill="#fff" fill-rule="evenodd"'
  const raw = await raster(`<path d="${p.d}" ${attr}/>`, s), m = new Float32Array(raw.length / 4)
  for (let i = 0; i < m.length; i++) m[i] = raw[i * 4 + 3] / 255
  return m
}
/** Smooth shape of a piece, in px of height. Weave is kept apart so the 3D jacket can add its own. */
async function heightOf(p, mask, s) {
  const w = W * s, h = H * s, puff = (p.puff ?? 20) * s, edge = (p.edge ?? 11) * s, b1 = blur(mask, w, h, edge * 0.42), b2 = blur(mask, w, h, edge * 1.9), out = new Float32Array(w * h)
  let groove
  if (p.seams) { const m = await alphaOf({ d: p.seams, stroke: 3 }, s); groove = blur(m, w, h, 1.6 * s) }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (b2[i] < 0.001) continue; let f = 0; for (const fn of p.folds ?? []) f += fn(x / s, y / s); out[i] = (b1[i] * 0.4 + b2[i] * 0.9) * puff + f * s - (groove ? groove[i] * 3.6 * s : 0) }
  return out
}
const norm = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l) }
const L1 = norm([-0.62, -0.6, 0.56]), L2 = norm([0.85, -0.05, 0.42]), HV = norm([L1[0], L1[1], L1[2] + 1])
function light(base, nx, ny, nz, m) {
  const d1 = nx * L1[0] + ny * L1[1] + nz * L1[2], d2 = Math.max(0, nx * L2[0] + ny * L2[1] + nz * L2[2]), k = Math.max(0, (d1 + 0.22) / 1.22), sp = Math.max(0, nx * HV[0] + ny * HV[1] + nz * HV[2]), rim = (1 - nz) ** 1.6
  const lit = 0.2 + k * 1.06 + d2 * 0.14, spec = (sp ** 40 * 0.7 + sp ** 10 * 0.22) * m.shine, glow = rim * m.sheen * (0.35 + k)
  return base.map((b) => { const dark = b ** 1.5 * 0.42 * (m.deep ?? 1), t = clamp(lit); let v = dark + (b - dark) * t + Math.max(0, lit - 1) * (1 - b) * 0.32; v += glow * (0.25 + b) * (1 - v); v += spec * (0.4 + 0.6 * b) * (1 - v * 0.5); return clamp(v) })
}
export async function sew(parts) {
  const N = W * H, col = new Float32Array(N * 3), alp = new Float32Array(N)
  for (const p of parts) {
    if (p.svg) {
      const d = await raster(p.svg)
      for (let i = 0; i < N; i++) { const a = d[i * 4 + 3] / 255; if (!a) continue; for (let c = 0; c < 3; c++) col[i * 3 + c] = col[i * 3 + c] * (1 - a) + (d[i * 4 + c] / 255) * a; alp[i] = a + alp[i] * (1 - a) }
      continue
    }
    const mask = await alphaOf(p, 1), hgt = await heightOf(p, mask, 1), m = CLOTH[p.cloth ?? 'jersey'], wv = WEAVE[m.weave], a0 = rgb(p.color), b0 = rgb(p.tone ?? p.color), turn = p.grain ?? 0, cs = Math.cos(turn), sn = Math.sin(turn)
    if (p.shadow !== 0) {
      const sh = blur(mask, W, H, p.soft ?? 8), o = W * 8 + 4
      for (let i = o; i < N; i++) { const s = sh[i - o] * 0.52 * (p.shadow ?? 1); if (s < 0.004 || !alp[i]) continue; for (let c = 0; c < 3; c++) col[i * 3 + c] *= 1 - s }
    }
    const full = new Float32Array(N), mix = new Float32Array(N)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!hgt[i]) continue; const [wh, wm] = wv(x * cs - y * sn, x * sn + y * cs); full[i] = hgt[i] + wh; mix[i] = clamp(wm) }
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, a = mask[i]; if (!a) continue
      const gx = (full[i + 1] - full[i - 1]) / 2, gy = (full[i + W] - full[i - W]) / 2, l = 1 / Math.hypot(gx, gy, 1)
      let base = [0, 1, 2].map((c) => a0[c] + (b0[c] - a0[c]) * mix[i])
      if (p.fade) { const f = p.fade(x, y); base = base.map((b) => b + (0.78 - b) * f) }
      const s = light(base, -gx * l, -gy * l, l, m)
      for (let c = 0; c < 3; c++) col[i * 3 + c] = col[i * 3 + c] * (1 - a) + s[c] * a
      alp[i] = a + alp[i] * (1 - a)
    }
  }
  // the soft shadow it throws on the swatch behind it
  const far = blur(alp, W, H, 16), out = Buffer.alloc(N * 4)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, sx = x - 9, sy = y - 15, s = sx >= 0 && sy >= 0 ? far[sy * W + sx] * 0.42 : 0, A = alp[i] + s * (1 - alp[i])
    for (let c = 0; c < 3; c++) out[i * 4 + c] = A ? clamp((col[i * 3 + c] * alp[i] + [0.03, 0.06, 0.05][c] * s * (1 - alp[i])) / A + (hash(x, y) - 0.5) / 255) * 255 : 0
    out[i * 4 + 3] = A * 255
  }
  return out
}

/* ---------- small parts ---------- */
const button = (x, y, r = 8, color = 'horn') => [{ d: ell(x, y, r), color, cloth: color === 'gold' ? 'metal' : 'leather', puff: 9, edge: 3, soft: 3 }, ...(r > 5 && color !== 'gold' ? [{ svg: [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]].map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="1.1" fill="#0d1512"/>`).join('') }] : [])]
const both = (p) => [p, { ...p, d: flip(p.d), seams: p.seams && flip(p.seams) }]
const armFolds = [F.drag(566, 396, 9, 5.5, 130, 2), F.drag(676, 560, 9, 5.5, 130, 5), F.drag(234, 396, 9, 5.5, 130, 7), F.drag(124, 560, 9, 5.5, 130, 9), F.crumple(4, 64, 3)]

/* ---------- the jacket ---------- */
export const JACKET = (color, tone, cloth = 'wool', trim = 'lining') => {
  const o = { color, tone, cloth }
  const front = 'M456 174C500 190 552 210 594 232C582 292 574 352 582 418C572 520 568 600 580 690C590 760 598 830 602 888C560 906 500 908 462 892C416 872 392 806 388 706L385 560C408 460 440 320 456 174Z'
  const sleeve = 'M594 230C642 256 662 326 670 424C684 560 694 700 694 822C672 836 634 838 612 830C610 706 600 560 580 440C572 360 578 290 594 230Z'
  const lapel = 'M385 564C436 520 520 440 538 318L486 302L452 250C444 352 414 470 385 564Z'
  return [
    { id: 'back', d: sym([0, 158], [[26, 158, 44, 160, 56, 172], [100, 190, 150, 208, 192, 232], [180, 292, 174, 352, 182, 418], [172, 520, 168, 600, 180, 690], [188, 760, 192, 820, 194, 870], [130, 884, 60, 886, 0, 886]]), color: trim, tone: '#c98812', cloth: 'silk', folds: [F.crumple(6, 80, 3), F.fall(7, 3, 200, 700, 4)] },
    { id: 'sleeveL', ...o, d: flip(sleeve), folds: armFolds, seams: flip('M640 832C640 700 630 560 606 460'), grain: 0.07 },
    { id: 'sleeveR', ...o, d: sleeve, folds: armFolds, seams: 'M640 832C640 700 630 560 606 460', grain: -0.07 },
    { id: 'frontL', ...o, d: flip(front), folds: [F.crumple(6, 120, 8), F.drag(224, 420, 11, 5, 150, 3)], seams: flip('M520 440C508 540 508 620 520 700') },
    { id: 'frontR', ...o, d: front, folds: [F.crumple(6, 120, 2), F.drag(576, 420, 11, 5, 150, 3)], seams: 'M520 440C508 540 508 620 520 700' },
    { id: 'square', d: 'M506 412L516 376L530 398L543 368L557 398L560 406Z', color: trim, tone: trim, cloth: 'silk', puff: 9, edge: 4, folds: [F.crumple(3, 16, 2)] },
    { id: 'welt', ...o, d: 'M500 414L562 402L565 422L503 435Z', puff: 7, edge: 4 },
    { id: 'flapL', ...o, d: flip('M476 692L570 678L575 722C544 736 506 742 480 740Z'), puff: 10, edge: 5 },
    { id: 'flapR', ...o, d: 'M476 692L570 678L575 722C544 736 506 742 480 740Z', puff: 10, edge: 5 },
    { id: 'lapelL', ...o, d: flip(lapel), puff: 13, edge: 7, grain: 0.35, folds: [F.crumple(2, 70, 4)] },
    { id: 'lapelR', ...o, d: lapel, puff: 13, edge: 7, grain: -0.35, folds: [F.crumple(2, 70, 5)] },
    { id: 'collar', ...o, d: sym([0, 146], [[34, 146, 58, 150, 74, 168], [96, 196, 116, 232, 128, 270], [92, 306], [72, 280, 56, 246, 50, 210], [44, 186, 26, 178, 0, 178]]), puff: 9, edge: 5 },
    { ...button(404, 566, 9)[0], id: 'btnA' }, button(404, 566, 9)[1], { ...button(408, 652, 9)[0], id: 'btnB' }, button(408, 652, 9)[1], ...[0, 1, 2].flatMap((i) => [...button(628, 800 - i * 19, 5), ...button(172, 800 - i * 19, 5)]),
  ]
}
const D = { jacket: () => JACKET('bottle', '#3b6654') }
// one tile per kind of clothing, for the bolts on the shelf and the swatches behind the cards
const TILES = { 'ground-bottle': ['twill', '#2a4a3e', '#335647'], 'ground-slate': ['twill', '#6a7a84', '#788892'], 'ground-camel': ['twill', '#b29463', '#bfa172'], 'ground-stone': ['twill', '#b2bab0', '#bfc6bc'], jersey: ['knit', '#4c5138', '#666c4b'], wool: ['herringbone', 'bottle', '#3b6654'], oxford: ['oxford', 'sky', '#dfe9ef'], denim: ['twill', 'indigo', '#6f86a8'], linen: ['linen', 'ivory', '#cfc2a4'], suede: ['suede', 'tan', '#96683a'], flannel: ['flannel', 'charcoal', '#6d757c'], cord: ['cord', 'tobacco', '#5e3a1f'], jacquard: ['jacquard', 'maroon', '#a4633a'], paper: ['flannel', '#dfe3dc', '#d3d9d0'] }

async function piece(name) {
  const png = await sharp(await sew(D[name]()), { raw: { width: W, height: H, channels: 4 } }).png().toBuffer()
  await sharp(png).webp({ quality: 84, alphaQuality: 90 }).toFile(`public/cloth/${name}-still.webp`)
}
async function tile(name) {
  const [w, a, b] = TILES[name], S = 320, A = rgb(a), B = rgb(b), h = (x, y) => WEAVE[w](mod(x, S), mod(y, S)), out = Buffer.alloc(S * S * 3)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const [, m] = h(x, y), gx = (h(x + 1, y)[0] - h(x - 1, y)[0]) / 2, gy = (h(x, y + 1)[0] - h(x, y - 1)[0]) / 2, l = 1 / Math.hypot(gx, gy, 1), s = light([0, 1, 2].map((c) => A[c] + (B[c] - A[c]) * clamp(m)), -gx * l, -gy * l, l, { shine: 0.05, sheen: 0.3 })
    for (let c = 0; c < 3; c++) out[(y * S + x) * 3 + c] = clamp(s[c] + (hash(x, y) - 0.5) * 0.03) * 255
  }
  await sharp(out, { raw: { width: S, height: S, channels: 3 } }).webp({ quality: 72 }).toFile(`public/cloth/${name}.webp`)
}
/** The jacket as loose pieces: red and green hold the way each point faces, blue holds the outline. */
async function pattern() {
  const s = 2, w = W * s, h = H * s, S = 2048, pad = 44, parts = JACKET('bottle', 'bottle').filter((p) => p.id), sheet = Buffer.alloc(S * S * 3), cut = []
  for (let i = 0; i < S * S; i++) { sheet[i * 3] = sheet[i * 3 + 1] = 128 }
  for (const p of parts) {
    const m = await alphaOf(p, s), hh = await heightOf(p, m, s); let a = w, b = h, c = 0, d = 0
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x] > 0.02) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y }
    cut.push({ p, m, hh, x: a, y: b, w: c - a + 1, h: d - b + 1 })
  }
  // largest first on shelves; k shrinks everything until it fits
  const order = [...cut].sort((a, b) => b.h - a.h); let k = 1
  for (;; k -= 0.02) { let x = pad, y = pad, row = 0, ok = true; for (const c of order) { const cw = Math.ceil(c.w * k), ch = Math.ceil(c.h * k); if (x + cw + pad > S) { x = pad; y += row + pad; row = 0 } if (y + ch + pad > S) { ok = false; break } c.u = x; c.v = y; c.cw = cw; c.ch = ch; x += cw + pad; row = Math.max(row, ch) } if (ok) break }
  for (const c of cut) for (let y = -pad / 2; y < c.ch + pad / 2; y++) for (let x = -pad / 2; x < c.cw + pad / 2; x++) {
    const sx = clamp(Math.round(c.x + x / k), 2, w - 3), sy = clamp(Math.round(c.y + y / k), 2, h - 3), i = sy * w + sx, o = ((c.v + y) * S + c.u + x) * 3, gx = (c.hh[i + 2] - c.hh[i - 2]) / 4, gy = (c.hh[i + 2 * w] - c.hh[i - 2 * w]) / 4, l = 1 / Math.hypot(gx, gy, 1)
    sheet[o] = clamp(0.5 - gx * l * 0.5) * 255; sheet[o + 1] = clamp(0.5 + gy * l * 0.5) * 255; sheet[o + 2] = c.m[i] * 255
  }
  const img = sharp(sheet, { raw: { width: S, height: S, channels: 3 } })
  await Promise.all([img.clone().jpeg({ quality: 82, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile('public/cloth/jacket.jpg'), img.clone().resize(1024).jpeg({ quality: 82, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile('public/cloth/jacket-sm.jpg')])
  writeFileSync('src/cloth/jacket.json', JSON.stringify(cut.map((c) => ({ id: c.p.id, d: c.p.d, box: [c.x / s, c.y / s, c.w / s, c.h / s].map((n) => +n.toFixed(1)), uv: [c.u / S, c.v / S, c.cw / S, c.ch / S].map((n) => +n.toFixed(5)) }))))
  console.log('jacket sheet fits at', k.toFixed(2))
}

/** The rolled end of a bolt: rings of cloth round a wooden core. A picture, because browsers are slow to draw these rings themselves. */
async function roll() {
  const W = 160, H = 308, turns = 20, rings = Array.from({ length: turns }, (_, i) => { const k = 0.28 + (0.72 * (i + 0.5)) / turns; return `<ellipse cx="80" cy="154" rx="${(78 * k).toFixed(1)}" ry="${(152 * k).toFixed(1)}" stroke-width="${(1.5 + (i % 3) * 0.35).toFixed(2)}"/>` }).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><radialGradient id="w"><stop offset="0" stop-color="#2a1c10"/><stop offset=".55" stop-color="#2a1c10"/><stop offset=".6" stop-color="#8a6a44"/><stop offset="1" stop-color="#6d5133"/></radialGradient><linearGradient id="s"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".5" stop-opacity="0"/><stop offset="1" stop-opacity=".5"/></linearGradient></defs><ellipse cx="80" cy="154" rx="80" ry="154" fill="#0f1f19"/><g fill="none" stroke="#5d7a6c">${rings}</g><ellipse cx="80" cy="154" rx="21" ry="40" fill="url(#w)"/><ellipse cx="80" cy="154" rx="80" ry="154" fill="url(#s)"/></svg>`
  await sharp(Buffer.from(svg)).webp({ quality: 88 }).toFile('public/cloth/bolt-end.webp')
}

if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const d of ['public/cloth', 'src/cloth']) mkdirSync(d, { recursive: true })
  const want = process.argv.slice(2), jobs = [...Object.keys(D).map((n) => ['piece', n]), ...Object.keys(TILES).map((n) => ['tile', n]), ['pattern', 'pattern'], ['roll', 'bolt-end']].filter(([, n]) => !want.length || want.some((w) => n.includes(w)))
  const t = Date.now()
  await Promise.all(Array.from({ length: Math.min(4, jobs.length) }, async () => { for (let j; (j = jobs.shift());) await new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: j }).on('error', no).on('exit', ok)) }))
  console.log(`done in ${((Date.now() - t) / 1000).toFixed(1)}s`)
} else if (!isMainThread) { const [k, n] = workerData; await { piece, tile, pattern, roll }[k](n) }
