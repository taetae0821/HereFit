import Delaunator from 'delaunator'
import type { Category, GarmentSpec } from './types.ts'

/**
 * 상품 실측 치수(cm)로 2D 패턴을 만들고 앞판·뒤판을 꿰맨 메시를 만든다.
 * 패턴의 모든 거리는 실제 치수(m)이므로 사이즈가 바뀌면 형태가 그만큼 달라진다.
 *
 * 패턴 좌표: u 좌우(중심 0), v 위아래(옆목점 또는 허리선 0, 아래가 -).
 */
export type Zone = 'shoulder' | 'chest' | 'waist' | 'hip' | 'sleeve' | 'length'
export const ZONES: Zone[] = ['shoulder', 'chest', 'waist', 'hip', 'sleeve', 'length']

export interface PatternMesh {
  kind: 'top' | 'bottom'
  category: Category
  /** 패턴 좌표 [u, v] * n */
  uv: Float32Array
  /** 0 앞판, 1 뒤판, 2 앞뒤가 만나는 솔기 */
  layer: Uint8Array
  index: Uint32Array
  /** 정점별 부위 강도: ZONES 순서로 n * ZONES.length */
  zones: Float32Array
  /** 목둘레(상의) 또는 허리둘레(하의) 고리. 앞 중심에서 시작해 한 바퀴 */
  ring: Uint32Array
  dims: TopDims | BottomDims
}
export interface TopDims {
  kind: 'top'
  neckHalf: number; neckFront: number; neckBack: number
  shoulderHalf: number; shoulderDrop: number
  chestHalf: number; waistHalf: number; hemHalf: number
  armhole: number; length: number; sleeve: number; cuff: number; angle: number
}
export interface BottomDims {
  kind: 'bottom'
  waistHalf: number; hipHalf: number; rise: number; backRise: number
  thigh: number; hem: number; inseam: number; legOffset: number
}
type Pt = [number, number]

const cm = (v: number | null | undefined, fallback: number) => (v ?? fallback) / 100

export function topDims(category: Category, s: GarmentSpec): TopDims {
  const chestHalf = cm(s.chestFlat, 54) / 2
  const long = category !== 'TSHIRT'
  const collar = category === 'SHIRT' || category === 'OUTER'
  const shoulderHalf = cm(s.shoulder, 48) / 2
  const sleeve = cm(s.sleeve, long ? 60 : 22)
  const cuff = long ? 0.112 + (chestHalf - 0.27) * 0.12 : 0.085 + chestHalf * 0.37
  // 짧은 소매는 가능한 한 내리고 긴소매는 밑선 길이가 확보되는 각도로 둔다. 소매 밑선이 몸판과 겹치지 않는 각도까지만 허용한다
  let deg = long ? 34 : 54
  while (deg > 12 && shoulderHalf + sleeve * Math.cos((deg * Math.PI) / 180) - cuff * Math.sin((deg * Math.PI) / 180) < chestHalf + 0.03) deg--
  return {
    kind: 'top',
    neckHalf: (collar ? 0.076 : category === 'HOODIE' ? 0.084 : 0.086) + (chestHalf - 0.27) * 0.1,
    neckFront: collar ? 0.07 : 0.088,
    neckBack: 0.018,
    shoulderHalf,
    shoulderDrop: 0.045,
    chestHalf,
    waistHalf: cm(s.waistFlat, (chestHalf * 200) * 0.985) / 2,
    hemHalf: cm(s.hemFlat, chestHalf * 200 * (category === 'HOODIE' ? 0.86 : 0.98)) / 2,
    armhole: 0.105 + chestHalf * 0.46,
    length: cm(s.length, 70),
    sleeve,
    cuff,
    angle: (deg * Math.PI) / 180,
  }
}
export function bottomDims(s: GarmentSpec): BottomDims {
  const hipHalf = cm(s.hipFlat, 52) / 2
  const thigh = cm(s.thighFlat, hipHalf * 200 * 0.6)
  return {
    kind: 'bottom',
    waistHalf: cm(s.waistFlat, 39) / 2,
    hipHalf,
    rise: cm(s.rise, 29),
    backRise: 0.075,
    thigh,
    hem: cm(s.hemFlat, 21),
    inseam: cm(s.inseam, 74),
    legOffset: 0.012,
  }
}

// ------------------------------------------------------------------ 윤곽선
type Edge = 'seam' | 'open' | 'neck'
interface Outline { pts: Pt[]; edge: Edge[] }

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const quad = (a: Pt, c: Pt, b: Pt, t: number): Pt => lerp(lerp(a, c, t), lerp(c, b, t), t)

function topOutline(d: TopDims, back: boolean): Outline {
  const pts: Pt[] = [], edge: Edge[] = []
  const push = (p: Pt, e: Edge) => { pts.push(p); edge.push(e) }
  const { half } = topCorners(d)
  // 오른쪽 절반: 목 중심 → 옆목 → 어깨끝 → 소매부리 → 겨드랑이 → 밑단 중심
  const nd = back ? d.neckBack : d.neckFront
  const right: [Pt, Edge][] = []
  const NN = 18
  for (let i = 0; i < NN; i++) {
    const a = (i / NN) * (Math.PI / 2)
    right.push([[d.neckHalf * Math.sin(a), -nd * Math.pow(Math.cos(a), back ? 1.6 : 0.95)], 'neck'])
  }
  right.push([half.hps, 'seam'], [half.tip, 'seam'], [half.cuffTop, 'open'], [half.cuffBottom, 'seam'])
  // 겨드랑이는 둥글게
  const u1 = lerp(half.underarm, half.cuffBottom, Math.min(0.5, 0.04 / Math.max(0.05, Math.hypot(half.cuffBottom[0] - half.underarm[0], half.cuffBottom[1] - half.underarm[1]))))
  const u2: Pt = [half.underarm[0] - 0.001, half.underarm[1] - 0.045]
  for (let i = 0; i <= 5; i++) right.push([quad(u1, half.underarm, u2, i / 5), 'seam'])
  const waistV = -(d.armhole + (d.length - d.armhole) * 0.45)
  right.push([[d.waistHalf, waistV], 'seam'], [[d.hemHalf, -d.length], 'open'])
  for (const [p, e] of right) push(p, e)
  // 왼쪽 절반은 반대 방향으로 대칭. 각 변의 종류는 시작점 기준이므로 한 칸 밀린다.
  for (let i = right.length - 1; i > 0; i--) push([-right[i][0][0], right[i][0][1]], right[i - 1][1])
  return { pts, edge }
}
export function topCorners(d: TopDims) {
  const tip: Pt = [d.shoulderHalf, -d.shoulderDrop]
  const c = Math.cos(d.angle), s = Math.sin(d.angle)
  const cuffTop: Pt = [tip[0] + d.sleeve * c, tip[1] - d.sleeve * s]
  const cuffBottom: Pt = [cuffTop[0] - d.cuff * s, cuffTop[1] - d.cuff * c]
  return { half: { hps: [d.neckHalf, 0] as Pt, tip, cuffTop, cuffBottom, underarm: [d.chestHalf, -d.armhole] as Pt } }
}

/** 실제 바지통(m). k: 0 밑위점, 1 밑단 */
export function legWidth(d: BottomDims, k: number) {
  const knee = d.thigh * 0.38 + d.hem * 0.62
  return k < 0.45 ? d.thigh + (knee - d.thigh) * Math.pow(Math.max(0, k) / 0.45, 0.8) : knee + (d.hem - knee) * ((k - 0.45) / 0.55)
}
/** 허벅지 실측은 안쪽으로 돌아가는 폭을 포함하므로, 윤곽은 엉덩이 폭에 맞춰 그리고 차이는 변 길이에 반영한다. */
export function drawnLegWidth(d: BottomDims, k: number) {
  return Math.min(legWidth(d, k), d.hipHalf + 0.004)
}

function bottomOutline(d: BottomDims): Outline {
  const crotchV = -d.rise
  const hemV = crotchV - d.inseam
  const at = (k: number) => ({ w: drawnLegWidth(d, k), v: crotchV - d.inseam * k })
  const leg = [0.12, 0.25, 0.45, 0.7]
  const right: [Pt, Edge][] = [
    [[0, 0], 'neck'],
    [[d.waistHalf, 0], 'seam'],
    [[d.waistHalf + (d.hipHalf - d.waistHalf) * 0.62, -d.rise * 0.32], 'seam'],
    [[d.hipHalf, -d.rise * 0.68], 'seam'],
    [[d.hipHalf + 0.004, crotchV], 'seam'],
    ...leg.map((k): [Pt, Edge] => [[d.legOffset + at(k).w, at(k).v], 'seam']),
    [[d.legOffset + d.hem, hemV], 'open'],
    [[d.legOffset, hemV], 'seam'],
    ...[...leg].reverse().map((k): [Pt, Edge] => [[d.legOffset, at(k).v], 'seam']),
    [[0.006, crotchV - 0.025], 'seam'],
    [[0, crotchV], 'seam'],
  ]
  const pts: Pt[] = [], edge: Edge[] = []
  for (const [p, e] of right) { pts.push(p); edge.push(e) }
  for (let i = right.length - 2; i > 0; i--) { pts.push([-right[i][0][0], right[i][0][1]]); edge.push(right[i][1]) }
  // 대칭 쪽 변 종류 보정(시작점 기준)
  const n = right.length
  for (let i = n - 1; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    edge[i] = a[1] === 0 && b[1] === 0 ? 'neck' : a[1] === hemV && b[1] === hemV ? 'open' : 'seam'
  }
  return { pts, edge }
}

function resample(o: Outline, step: number) {
  const pts: Pt[] = [], edge: Edge[] = []
  for (let i = 0; i < o.pts.length; i++) {
    const a = o.pts[i], b = o.pts[(i + 1) % o.pts.length]
    const len = Math.hypot(a[0] - b[0], a[1] - b[1])
    if (len < 1e-6) continue
    const n = Math.max(1, Math.round(len / step))
    for (let k = 0; k < n; k++) { pts.push(lerp(a, b, k / n)); edge.push(o.edge[i]) }
  }
  return { pts, edge }
}
function inside(poly: Pt[], x: number, y: number) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c
  }
  return c
}
function distToPoly(poly: Pt[], x: number, y: number) {
  let m = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i]
    const dx = bx - ax, dy = by - ay
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
    m = Math.min(m, Math.hypot(x - ax - dx * t, y - ay - dy * t))
  }
  return m
}

function triangulate(poly: Pt[], step: number) {
  const pts: Pt[] = [...poly]
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
  for (const [x, y] of poly) { u0 = Math.min(u0, x); u1 = Math.max(u1, x); v0 = Math.min(v0, y); v1 = Math.max(v1, y) }
  const dy = step * 0.866
  let row = 0
  // 좌우 대칭 육각 격자
  for (let y = v1 - dy * 0.5; y > v0; y -= dy, row++) {
    const off = row % 2 ? step / 2 : 0
    for (let k = 0; k * step + off <= u1 + step; k++) {
      const x = k * step + off
      for (const sx of x === 0 ? [0] : [x, -x]) {
        if (inside(poly, sx, y) && distToPoly(poly, sx, y) > step * 0.55) pts.push([sx, y])
      }
    }
  }
  const del = Delaunator.from(pts)
  const tris: number[] = []
  for (let t = 0; t < del.triangles.length; t += 3) {
    const [a, b, c] = [del.triangles[t], del.triangles[t + 1], del.triangles[t + 2]]
    const cx = (pts[a][0] + pts[b][0] + pts[c][0]) / 3, cy = (pts[a][1] + pts[b][1] + pts[c][1]) / 3
    const area = Math.abs((pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]))
    if (area < 1e-9 || !inside(poly, cx, cy)) continue
    // 반시계 방향으로 통일
    const ccw = (pts[b][0] - pts[a][0]) * (pts[c][1] - pts[a][1]) - (pts[b][1] - pts[a][1]) * (pts[c][0] - pts[a][0]) > 0
    tris.push(a, ccw ? b : c, ccw ? c : b)
  }
  return { pts, tris }
}

const bump = (x: number, c: number, w: number) => Math.exp(-(((x - c) / w) ** 2))
const sstep = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }

/** 소매 안쪽이면 1에 가까운 값과 소매축 거리/폭 비율을 돌려준다. */
export function sleeveCoord(d: TopDims, u: number, v: number) {
  const { half } = topCorners(d)
  const au = Math.abs(u)
  const [tx, ty] = half.tip, [ux, uy] = half.underarm
  // 암홀선(어깨끝→겨드랑이)에서 바깥쪽으로의 거리
  const ex = ux - tx, ey = uy - ty, el = Math.hypot(ex, ey)
  const out = ((au - tx) * -ey + (v - ty) * ex) / el
  const c = Math.cos(d.angle), s = Math.sin(d.angle)
  const along = (au - tx) * c - (v - ty) * s
  const across = -(au - tx) * s - (v - ty) * c
  const k = Math.max(0, Math.min(1, along / d.sleeve))
  const top = el * 0.96
  const width = top + (d.cuff - top) * k
  return { out, along, across: Math.max(0, Math.min(1, across / width)) }
}

export function buildPattern(category: Category, spec: GarmentSpec, step = 0.0125): PatternMesh {
  const bottom = category === 'PANTS'
  const dims = bottom ? bottomDims(spec) : topDims(category, spec)
  const outF = resample(dims.kind === 'bottom' ? bottomOutline(dims) : topOutline(dims, false), step)
  const outB = resample(dims.kind === 'bottom' ? bottomOutline(dims) : topOutline(dims, true), step)
  const F = triangulate(outF.pts, step), B = triangulate(outB.pts, step)

  // 앞판 전체 + 뒤판 중 솔기를 제외한 정점
  const uv: number[] = [], layer: number[] = []
  const nearestFront = new Map<string, number>()
  const key = (p: Pt) => `${Math.round(p[0] * 1e5)},${Math.round(p[1] * 1e5)}`
  const isSeam = (o: typeof outF, i: number) => {
    const prev = o.edge[(i - 1 + o.edge.length) % o.edge.length]
    return o.edge[i] === 'seam' || prev === 'seam'
  }
  F.pts.forEach((p, i) => {
    uv.push(p[0], p[1])
    const seam = i < outF.pts.length && isSeam(outF, i)
    layer.push(seam ? 2 : 0)
    if (seam) nearestFront.set(key(p), i)
  })
  const mapB = B.pts.map((p, i) => {
    if (i < outB.pts.length && isSeam(outB, i)) {
      const f = nearestFront.get(key(p))
      if (f !== undefined) return f
    }
    uv.push(p[0], p[1])
    layer.push(1)
    return layer.length - 1
  })
  const index: number[] = [...F.tris]
  for (let t = 0; t < B.tris.length; t += 3) index.push(mapB[B.tris[t]], mapB[B.tris[t + 2]], mapB[B.tris[t + 1]])

  // 목/허리 고리: 앞 중심 → +u → 뒤 중심 → -u
  const loop = (o: typeof outF) => o.pts.map((p, i) => ({ p, i })).filter(({ i }) => o.edge[i] === 'neck' || o.edge[(i - 1 + o.edge.length) % o.edge.length] === 'neck')
  const front = loop(outF), back = loop(outB)
  const ring: number[] = []
  const pushR = (i: number) => { if (!ring.includes(i)) ring.push(i) }
  front.filter((q) => q.p[0] >= 0).sort((a, b) => a.p[0] - b.p[0]).forEach((q) => pushR(q.i))
  back.sort((a, b) => b.p[0] - a.p[0]).forEach((q) => pushR(mapB[q.i]))
  front.filter((q) => q.p[0] < 0).sort((a, b) => a.p[0] - b.p[0]).forEach((q) => pushR(q.i))

  const n = layer.length
  const zones = new Float32Array(n * ZONES.length)
  for (let i = 0; i < n; i++) {
    const u = uv[i * 2], v = uv[i * 2 + 1], o = i * ZONES.length
    if (dims.kind === 'top') {
      const sl = sleeveCoord(dims, u, v)
      const body = 1 - sstep(-0.012, 0.012, sl.out)
      zones[o] = bump(v, -dims.shoulderDrop * 0.6, 0.055) * body
      zones[o + 1] = bump(v, -dims.armhole - 0.01, 0.05) * body
      zones[o + 2] = bump(v, -(dims.armhole + (dims.length - dims.armhole) * 0.5), 0.05) * body
      zones[o + 4] = (1 - body) * (dims.sleeve > 0.4 ? sstep(dims.sleeve - 0.22, dims.sleeve - 0.04, sl.along) : 1)
      zones[o + 5] = sstep(-dims.length + 0.09, -dims.length + 0.02, v) * body
    } else {
      zones[o + 2] = sstep(-0.075, -0.03, v)
      zones[o + 3] = bump(v, -dims.rise * 0.68, 0.055)
      zones[o + 5] = sstep(-dims.rise - dims.inseam + 0.12, -dims.rise - dims.inseam + 0.03, v)
    }
  }
  return {
    kind: dims.kind, category, dims,
    uv: Float32Array.from(uv), layer: Uint8Array.from(layer), index: Uint32Array.from(index),
    zones, ring: Uint32Array.from(ring),
  }
}
