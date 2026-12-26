import * as THREE from 'three'
import { atlasOf } from './garment.ts'
import { buildPattern, topCorners, type BottomDims, type TopDims } from './pattern.ts'
import type { Category, GarmentSpec } from './types.ts'

/** 봉제선·시보리·단추·주머니 등을 패턴 좌표(m) 위에 직접 그린다. 치수가 바뀌면 같이 움직인다. */
export function garmentTextures(category: Category, spec: GarmentSpec) {
  const p = buildPattern(category, spec, 0.06)
  const at = atlasOf(p)
  const W = 2048, H = Math.min(2048, Math.round((W / 2) * (at.height / at.width)))
  const s = W / 2 / at.width
  const make = (bg: string) => {
    const c = document.createElement('canvas')
    c.width = W; c.height = H
    const g = c.getContext('2d')!
    g.fillStyle = bg
    g.fillRect(0, 0, W, H)
    return { c, g }
  }
  const col = make('#fff'), bmp = make('#808080')
  grain(bmp.g, W, H, category)
  if (category === 'PANTS') denim(col.g, W, H)

  for (const back of [false, true]) {
    for (const layer of [col, bmp]) {
      const g = layer.g, bump = layer === bmp
      g.save()
      g.translate((back ? W / 2 : 0) + at.u0 * s, at.v0 * s)
      g.scale(s, s) // 이후 단위는 m, 아래로 +
      const pen: Pen = {
        g, bump, back,
        line(pts, w = 0.0016, dash) {
          g.beginPath()
          pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
          g.lineWidth = w
          g.setLineDash(dash ?? [])
          g.strokeStyle = bump ? 'rgba(20,20,20,.9)' : 'rgba(0,0,0,.2)'
          g.stroke()
          g.setLineDash([])
        },
        both(pts, w, dash) { this.line(pts, w, dash); this.line(pts.map(([x, y]) => [-x, y]), w, dash) },
        ribs(x0, y0, x1, y1, depth, n) {
          // (x0,y0)-(x1,y1) 변에서 depth 만큼 안쪽으로 골지
          const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy)
          const nx = -dy / l, ny = dx / l
          for (let i = 0; i <= n; i++) {
            const t = i / n
            const a: P2 = [x0 + dx * t, y0 + dy * t]
            g.beginPath()
            g.moveTo(...a)
            g.lineTo(a[0] + nx * depth, a[1] + ny * depth)
            g.lineWidth = (l / n) * 0.42
            g.strokeStyle = bump ? 'rgba(0,0,0,.75)' : 'rgba(0,0,0,.13)'
            g.stroke()
          }
        },
      }
      if (p.dims.kind === 'top') drawTop(pen, category, p.dims)
      else drawPants(pen, p.dims)
      g.restore()
    }
  }
  const tex = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.anisotropy = 8
    return t
  }
  return { map: tex(col.c, true), bumpMap: tex(bmp.c, false) }
}

type P2 = [number, number]
interface Pen {
  g: CanvasRenderingContext2D
  bump: boolean
  back: boolean
  line(pts: P2[], w?: number, dash?: number[]): void
  both(pts: P2[], w?: number, dash?: number[]): void
  ribs(x0: number, y0: number, x1: number, y1: number, depth: number, n: number): void
}
const STITCH = [0.0035, 0.0018]

function drawTop(p: Pen, category: Category, d: TopDims) {
  const { half } = topCorners(d)
  const f = ([x, y]: P2): P2 => [x, -y]
  const tip = f(half.tip), ct = f(half.cuffTop), cb = f(half.cuffBottom), ua = f(half.underarm)
  // 암홀 솔기: 살짝 안으로 휜 곡선
  const arm: P2[] = Array.from({ length: 13 }, (_, i) => {
    const t = i / 12
    return [tip[0] + (ua[0] - tip[0]) * t - Math.sin(t * Math.PI) * 0.014, tip[1] + (ua[1] - tip[1]) * t]
  })
  p.both(arm, 0.0022)
  const rib = category === 'HOODIE' || category === 'OUTER'
  const cuffIn = (k: number): P2[] => {
    const lx = ct[0] - tip[0], ly = ct[1] - tip[1], l = Math.hypot(lx, ly)
    const ox = (-lx / l) * k, oy = (-ly / l) * k
    return [[ct[0] + ox, ct[1] + oy], [cb[0] + ox, cb[1] + oy]]
  }
  if (rib) {
    const depth = 0.058
    p.both(cuffIn(depth), 0.003)
    p.both([[0, d.length - depth], [d.hemHalf + 0.03, d.length - depth]], 0.003)
    p.ribs(d.hemHalf, d.length, -d.hemHalf, d.length, depth, 110)
    for (const m of [1, -1]) {
      p.g.save(); p.g.scale(m, 1)
      p.ribs(ct[0], ct[1], cb[0], cb[1], depth, 26)
      p.g.restore()
    }
  } else if (category === 'SHIRT') {
    p.both(cuffIn(0.06), 0.0022)
    p.both([[0, d.length - 0.012], [d.hemHalf, d.length - 0.012]], 0.0012, STITCH)
  } else {
    for (const k of [0.02, 0.0225]) {
      p.both([[0, d.length - k], [d.hemHalf, d.length - k]], 0.0011, STITCH)
      p.both(cuffIn(k), 0.0011, STITCH)
    }
  }
  const nf = d.neckFront
  if (!p.back && category === 'SHIRT') {
    p.line([[-0.017, nf - 0.01], [-0.017, d.length]], 0.0014)
    p.line([[0.017, nf - 0.01], [0.017, d.length]], 0.0024)
    for (let y = nf + 0.03; y < d.length - 0.06; y += 0.088) button(p, 0, y, 0.0056)
    // 가슴 주머니
    const y0 = d.armhole - 0.055, x0 = d.chestHalf * 0.28
    p.line([[x0, y0], [x0 + 0.115, y0], [x0 + 0.115, y0 + 0.11], [x0 + 0.0575, y0 + 0.13], [x0, y0 + 0.11], [x0, y0]], 0.0022)
    p.line([[x0, y0 + 0.022], [x0 + 0.115, y0 + 0.022]], 0.001, STITCH)
  }
  if (p.back && category === 'SHIRT') p.line([[-d.shoulderHalf, 0.075], [d.shoulderHalf, 0.075]], 0.002)
  if (!p.back && category === 'HOODIE') {
    const y1 = d.length - 0.06, y0 = y1 - 0.19, w = 0.16
    p.line([[-w, y1], [-w, y0 + 0.11], [-w + 0.055, y0], [w - 0.055, y0], [w, y0 + 0.11], [w, y1]], 0.003)
    p.line([[-w + 0.008, y1], [-w + 0.008, y0 + 0.113], [-w + 0.06, y0 + 0.008], [w - 0.06, y0 + 0.008], [w - 0.008, y0 + 0.113], [w - 0.008, y1]], 0.001, STITCH)
  }
  if (!p.back && category === 'OUTER') {
    const g = p.g
    g.fillStyle = p.bump ? '#b8b8b8' : 'rgba(0,0,0,.34)'
    g.fillRect(-0.006, nf - 0.02, 0.012, d.length)
    for (let y = nf; y < d.length; y += 0.004) p.line([[-0.004, y], [0.004, y]], 0.0014)
    p.line([[-0.016, nf - 0.02], [-0.016, d.length]], 0.0012, STITCH)
    p.line([[0.016, nf - 0.02], [0.016, d.length]], 0.0012, STITCH)
    p.both([[d.chestHalf * 0.5, d.length - 0.24], [d.chestHalf * 0.78, d.length - 0.1]], 0.0055)
  }
  if (p.back && category === 'OUTER') p.line([[-d.shoulderHalf, 0.09], [d.shoulderHalf, 0.09]], 0.0022)
}

function drawPants(p: Pen, d: BottomDims) {
  const wb = 0.036
  p.line([[-d.waistHalf - 0.02, wb], [d.waistHalf + 0.02, wb]], 0.0026)
  p.line([[-d.waistHalf - 0.02, wb + 0.004], [d.waistHalf + 0.02, wb + 0.004]], 0.001, STITCH)
  for (const x of p.back ? [-0.13, 0, 0.13] : [-0.1, 0.1]) p.line([[x, 0], [x, wb + 0.006]], 0.011)
  p.line([[0, wb], [0, d.rise]], 0.0028)
  const hem = d.rise + d.inseam - 0.025
  p.both([[0, hem], [d.thigh + 0.02, hem]], 0.0012, STITCH)
  if (p.back) {
    p.both([[0, wb + 0.045], [d.hipHalf, wb + 0.025]], 0.002)
    p.both([[0.05, 0.105], [0.19, 0.1], [0.185, 0.225], [0.12, 0.25], [0.055, 0.23], [0.05, 0.105]], 0.0026)
  } else {
    const c: P2[] = Array.from({ length: 10 }, (_, i) => {
      const t = (i / 9) * (Math.PI / 2)
      return [d.waistHalf - 0.085 + Math.sin(t) * 0.11 , wb + (1 - Math.cos(t)) * 0.085]
    })
    p.both(c, 0.003)
    p.line([[0.038, wb], [0.036, d.rise * 0.52], [0.022, d.rise * 0.64], [0, d.rise * 0.68]], 0.0012, STITCH)
    button(p, 0, wb / 2, 0.008)
  }
}
function button(p: Pen, x: number, y: number, r: number) {
  const g = p.g
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2)
  g.fillStyle = p.bump ? '#f4f4f4' : 'rgba(0,0,0,.10)'
  g.fill()
  g.lineWidth = 0.0012
  g.strokeStyle = p.bump ? '#111' : 'rgba(0,0,0,.45)'
  g.stroke()
  g.fillStyle = 'rgba(0,0,0,.55)'
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.arc(x + a * r * 0.27, y + b * r * 0.27, r * 0.13, 0, 7); g.fill() }
}

function rng(seed: number) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647) }
function grain(g: CanvasRenderingContext2D, W: number, H: number, category: Category) {
  const im = g.getImageData(0, 0, W, H), r = rng(7)
  const amp = category === 'HOODIE' ? 34 : category === 'PANTS' ? 30 : category === 'SHIRT' ? 16 : 20
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4
    const weave = category === 'PANTS' ? (((x + y) % 5) - 2) * 6 : 0
    const v = 128 + (r() - 0.5) * amp + weave
    im.data[o] = im.data[o + 1] = im.data[o + 2] = v
  }
  g.putImageData(im, 0, 0)
}
function denim(g: CanvasRenderingContext2D, W: number, H: number) {
  const im = g.getImageData(0, 0, W, H), r = rng(11)
  const colNoise = Float32Array.from({ length: W }, () => r() * 18)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const o = (y * W + x) * 4
    const v = 255 - colNoise[x] - r() * 26
    im.data[o] = im.data[o + 1] = im.data[o + 2] = v
  }
  g.putImageData(im, 0, 0)
}
