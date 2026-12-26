import { computeNormals, slicePoints, type BodyAsset } from './bodyModel.ts'
import { drawnLegWidth, legWidth, sleeveCoord, type BottomDims, type PatternMesh, type TopDims } from './pattern.ts'
import { buildSdf, gradSdf, sampleSdf, type Sdf } from './sdf.ts'

/**
 * 근사 드레이프.
 *
 * 패턴 변 길이를 유지하면서 중력과 몸 충돌만 계산하는 위치 기반(PBD) 형태 근사다.
 * 원단의 두께·신축·마찰 실측값을 쓰는 의류 물리 시뮬레이션이 아니며, 압력이나 장력을 계산하지 않는다.
 */
export interface DrapeInput {
  asset: BodyAsset
  positions: Float32Array
  pattern: PatternMesh
  /** 안에 이미 입은 하의가 있으면 그 허리선 높이(m). 상의가 그 위로 떨어지게 한다. */
  underWaistY?: number
  sdf?: Sdf
}
export interface DrapeResult {
  positions: Float32Array
  normals: Float32Array
}
const GAP = 0.0055
type V3 = [number, number, number]

export function bodySdf(asset: BodyAsset, positions: Float32Array): Sdf {
  let top = 0
  for (let i = 1; i < positions.length; i += 3) top = Math.max(top, positions[i])
  return buildSdf(positions, computeNormals(positions, asset.index), asset, 0.03, top * 0.9)
}

export function drape(input: DrapeInput): DrapeResult {
  const { asset, positions: body, pattern } = input
  const sdf = input.sdf ?? bodySdf(asset, body)
  const x = pattern.dims.kind === 'top'
    ? placeTop(asset, body, sdf, pattern, pattern.dims)
    : placeBottom(asset, body, pattern, pattern.dims)
  const kinematic = pattern.kind === 'bottom' ? pinWaist(sdf, x, pattern) : null
  const c = constraints(pattern)
  simulate(x, pattern, sdf, kinematic, c, input.underWaistY)
  relax(x, pattern, sdf, c, input.underWaistY)
  return { positions: x, normals: computeNormals(x, pattern.index) }
}

// ------------------------------------------------------------------ 초기 배치
interface Section { y: number; cx: number; cz: number; a: number; b: number }
function section(asset: BodyAsset, body: Float32Array, y: number): Section {
  const pts = slicePoints(asset, body, y)
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (const [px, pz] of pts) { x0 = Math.min(x0, px); x1 = Math.max(x1, px); z0 = Math.min(z0, pz); z1 = Math.max(z1, pz) }
  if (!pts.length) return { y, cx: 0, cz: 0, a: 0.15, b: 0.1 }
  return { y, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, a: (x1 - x0) / 2, b: (z1 - z0) / 2 }
}
function sectionTable(asset: BodyAsset, body: Float32Array, y0: number, y1: number, n = 40) {
  const rows = Array.from({ length: n }, (_, i) => section(asset, body, y0 + ((y1 - y0) * i) / (n - 1)))
  return (y: number): Section => {
    const t = Math.max(0, Math.min(n - 1.001, ((y - y0) / (y1 - y0)) * (n - 1)))
    const i = Math.floor(t), f = t - i, p = rows[i], q = rows[i + 1]
    const m = (a: number, b: number) => a + (b - a) * f
    return { y, cx: m(p.cx, q.cx), cz: m(p.cz, q.cz), a: m(p.a, q.a), b: m(p.b, q.b) }
  }
}

/** 팔 중심선과 반지름. side: +1 = +x 쪽 */
export function armAxis(asset: BodyAsset, body: Float32Array, side: 1 | -1) {
  const L = asset.landmarks
  const s = side === 1 ? 'L' : 'R'
  const at = (i: number): V3 => [body[i * 3], body[i * 3 + 1], body[i * 3 + 2]]
  const A = at(L[`acromion${s}`]), E = at(L[`elbow${s}`]), W = at(L[`wrist${s}`])
  const l1 = Math.hypot(E[0] - A[0], E[1] - A[1], E[2] - A[2]), l2 = Math.hypot(W[0] - E[0], W[1] - E[1], W[2] - E[2])
  const total = l1 + l2
  const BINS = 18
  const acc = Array.from({ length: BINS }, () => ({ n: 0, c: [0, 0, 0] as V3, r: 0 }))
  const proj = (p: V3) => {
    const seg = (P: V3, Q: V3, l: number) => ((p[0] - P[0]) * (Q[0] - P[0]) + (p[1] - P[1]) * (Q[1] - P[1]) + (p[2] - P[2]) * (Q[2] - P[2])) / l
    const t1 = seg(A, E, l1)
    return t1 < l1 ? t1 : l1 + Math.max(0, seg(E, W, l2))
  }
  const want = side === 1 ? 1 : 2
  const list: [number, V3][] = []
  for (let i = 0; i < asset.region.length; i++) {
    if (asset.region[i] !== want) continue
    const p = at(i), t = proj(p)
    if (t < 0 || t > total * 1.02) continue
    const b = Math.min(BINS - 1, Math.floor((t / total) * BINS))
    acc[b].n++
    for (let k = 0; k < 3; k++) acc[b].c[k] += p[k]
    list.push([b, p])
  }
  acc.forEach((a) => { if (a.n) for (let k = 0; k < 3; k++) a.c[k] /= a.n })
  for (const [b, p] of list) acc[b].r = Math.max(acc[b].r, Math.hypot(p[0] - acc[b].c[0], p[1] - acc[b].c[1], p[2] - acc[b].c[2]) * 0.9)
  const first = acc.findIndex((a) => a.n > 8)
  for (let i = 0; i < first; i++) acc[i] = acc[first]
  for (let i = 1; i < BINS; i++) if (acc[i].n < 4) acc[i] = acc[i - 1]
  return {
    total,
    at(t: number): { c: V3; r: number; d: V3 } {
      const f = Math.max(0, Math.min(BINS - 1.001, (t / total) * BINS - 0.5)), i = Math.floor(f), w = f - i
      const p = acc[i], q = acc[i + 1]
      const c = p.c.map((v, k) => v + (q.c[k] - v) * w) as V3
      const lo = acc[Math.max(0, i - 1)].c, hi = acc[Math.min(BINS - 1, i + 2)].c
      const d = hi.map((v, k) => v - lo[k]) as V3
      const l = Math.hypot(...d) || 1
      const over = Math.max(0, t - total * 0.97)
      return { c: c.map((v, k) => v + (d[k] / l) * over) as V3, r: p.r + (q.r - p.r) * w, d: d.map((v) => v / l) as V3 }
    },
  }
}

const sstep = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }

/** 위에서 내려다본 몸 표면 높이 */
function surfaceTop(sdf: Sdf, x: number, z: number, yFrom: number) {
  for (let y = yFrom; y > yFrom - 0.5; y -= 0.004) if (sampleSdf(sdf, x, y, z) < 0.006) return y
  return yFrom - 0.5
}

function placeTop(asset: BodyAsset, body: Float32Array, sdf: Sdf, p: PatternMesh, d: TopDims): Float32Array {
  const L = asset.landmarks
  const Y = (i: number) => body[i * 3 + 1]
  const acr = (Y(L.acromionL) + Y(L.acromionR)) / 2
  const zs = (body[L.acromionL * 3 + 2] + body[L.acromionR * 3 + 2]) / 2
  const neckZ = body[L.neckBack * 3 + 2] * 0.45 + body[L.neckFront * 3 + 2] * 0.55
  // 어깨선이 몸 위에 놓이는 높이
  let y0 = -Infinity
  for (let k = 3; k <= 8; k++) {
    const u = d.neckHalf + ((d.shoulderHalf - d.neckHalf) * k) / 8
    if (u > Math.abs(body[L.acromionL * 3]) + 0.01) break
    const v = (-d.shoulderDrop * k) / 8
    for (const sg of [1, -1]) y0 = Math.max(y0, surfaceTop(sdf, u * sg, zs, acr + 0.2) - v + 0.012)
  }
  const sec = sectionTable(asset, body, Y(L.crotch) + 0.02, acr - 0.03)
  const arms = { 1: armAxis(asset, body, 1), [-1]: armAxis(asset, body, -1) } as Record<1 | -1, ReturnType<typeof armAxis>>
  const under = (d.chestHalf - d.shoulderHalf) * Math.cos(d.angle) + (d.armhole - d.shoulderDrop) * Math.sin(d.angle)
  const n = p.layer.length
  const out = new Float32Array(n * 3)
  const shoulderLine = (u: number) => (Math.abs(u) < d.neckHalf ? 0 : (-d.shoulderDrop * (Math.abs(u) - d.neckHalf)) / (d.shoulderHalf - d.neckHalf))
  for (let i = 0; i < n; i++) {
    const u = p.uv[i * 2], v = p.uv[i * 2 + 1]
    const face = p.layer[i] === 0 ? 1 : p.layer[i] === 1 ? -1 : 0
    const side: 1 | -1 = u >= 0 ? 1 : -1
    // --- 몸판
    const y = y0 + v
    const s = sec(Math.max(y, Y(L.crotch) + 0.02))
    const halfW = v < -d.armhole
      ? d.chestHalf + (d.hemHalf - d.chestHalf) * ((-v - d.armhole) / (d.length - d.armhole))
      : d.shoulderHalf + (d.chestHalf - d.shoulderHalf) * Math.max(0, -v / d.armhole)
    const r = Math.max(-1, Math.min(1, u / halfW))
    const low = sstep(d.armhole * 0.45, d.armhole * 0.95, -v)
    const a = s.a + 0.018, b = s.b + 0.018
    const tx = Math.sin((r * Math.PI) / 2) * a + s.cx
    const tz = s.cz + face * b * Math.pow(Math.max(0, Math.cos((r * Math.PI) / 2)), 0.7)
    // 가슴 위쪽: 앞뒤 방향으로 몸 표면까지 붙인다
    const ux = u * Math.min(1, (Math.abs(body[L.acromionL * 3]) + 0.012) / d.shoulderHalf)
    let uz = zs * 0.6 + neckZ * 0.4
    if (face !== 0) {
      const below = Math.max(0, shoulderLine(u) - v)
      let z = uz + face * 0.24
      while ((z - uz) * face > 0 && sampleSdf(sdf, ux, y, z) > 0.012) z -= face * 0.004
      uz += face * Math.max(Math.abs(z - uz), Math.min(0.03, below * 0.6))
    }
    let px = ux + (tx - ux) * low, py = y, pz = uz + (tz - uz) * low
    // --- 소매
    const sl = sleeveCoord(d, u, v)
    if (sl.out > 0) {
      const ax = arms[side]
      // 암홀선을 겨드랑이 높이에 맞춰, 소매 밑선이 팔 아래쪽으로 밀리지 않게 한다
      const a0 = sl.across * under, b0 = sl.across * Math.min(under, 0.115)
      const f = Math.max(0, (sl.along - a0) / (d.sleeve - a0))
      const t = b0 + f * (d.sleeve - b0) + Math.max(0, d.shoulderHalf - Math.abs(body[L.acromionL * 3]))
      const { c, r: rad, d: dir } = ax.at(Math.min(t, ax.total * 1.15))
      const phi = sl.across * Math.PI
      // 팔 축에 수직인 위/바깥 방향
      const dotUp = dir[0] * side
      let nx = side - dir[0] * dotUp, ny = -dir[1] * dotUp, nz = -dir[2] * dotUp
      const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl
      const bx = dir[1] * nz - dir[2] * ny, by = dir[2] * nx - dir[0] * nz, bz = dir[0] * ny - dir[1] * nx
      const sb = bz > 0 ? 1 : -1
      // 손목보다 넓은 손에 소매부리가 걸리지 않게 끝으로 갈수록 여유를 두고 시작한다
      const R = rad + 0.012 + 0.03 * sstep(ax.total * 0.78, ax.total * 1.0, t)
      const cp = Math.cos(phi) * R, sp = Math.sin(phi) * R * face * sb
      const qx = c[0] + nx * cp + bx * sp, qy = c[1] + ny * cp + by * sp, qz = c[2] + nz * cp + bz * sp
      const w = sstep(0, 0.07, sl.out)
      px += (qx - px) * w; py += (qy - py) * w; pz += (qz - pz) * w
    }
    out[i * 3] = px; out[i * 3 + 1] = py; out[i * 3 + 2] = pz
  }
  return out
}

function placeBottom(asset: BodyAsset, body: Float32Array, p: PatternMesh, d: BottomDims): Float32Array {
  const L = asset.landmarks
  const crotchY = body[L.crotch * 3 + 1]
  const waistY = crotchY + d.rise - 0.012
  const sec = sectionTable(asset, body, crotchY + 0.01, Math.max(waistY, crotchY + 0.2) + 0.02)
  // 다리 중심선
  const BINS = 24
  const legs = { 1: legAxis(1), [-1]: legAxis(-1) } as Record<1 | -1, (y: number) => { x: number; z: number; r: number }>
  function legAxis(side: 1 | -1) {
    const b = Array.from({ length: BINS }, () => ({ n: 0, x: 0, z: 0, x0: 9, x1: -9, z0: 9, z1: -9 }))
    for (let i = 0; i < asset.region.length; i++) {
      const x = body[i * 3], y = body[i * 3 + 1], z = body[i * 3 + 2]
      if (y > crotchY || x * side <= 0 || asset.region[i] === 1 || asset.region[i] === 2 || y < 0.06) continue
      const q = b[Math.min(BINS - 1, Math.floor((y / crotchY) * BINS))]
      q.n++; q.x0 = Math.min(q.x0, x); q.x1 = Math.max(q.x1, x); q.z0 = Math.min(q.z0, z); q.z1 = Math.max(q.z1, z)
    }
    const ok = b.map((q) => (q.n > 3 ? { x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2, r: Math.max(q.x1 - q.x0, q.z1 - q.z0) / 2 } : null))
    const first = ok.find(Boolean)!
    for (let i = 0; i < BINS; i++) ok[i] ??= ok[i - 1] ?? first
    return (y: number) => {
      const f = Math.max(0, Math.min(BINS - 1.001, (y / crotchY) * BINS - 0.5)), i = Math.floor(f), w = f - i, A = ok[i]!, B = ok[i + 1]!
      return { x: A.x + (B.x - A.x) * w, z: A.z + (B.z - A.z) * w, r: A.r + (B.r - A.r) * w }
    }
  }
  const n = p.layer.length
  const out = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const u = p.uv[i * 2], v = p.uv[i * 2 + 1]
    const face = p.layer[i] === 0 ? 1 : p.layer[i] === 1 ? -1 : 0
    const side: 1 | -1 = u >= 0 ? 1 : -1
    const y = Math.max(0.02, waistY + v)
    const s = sec(Math.max(y, crotchY + 0.01))
    const wHere = -v < d.rise * 0.66 ? d.waistHalf + (d.hipHalf - d.waistHalf) * Math.min(1, -v / (d.rise * 0.66)) : d.hipHalf + 0.004
    const r = Math.max(-1, Math.min(1, u / wHere))
    const tx = s.cx + Math.sin((r * Math.PI) / 2) * (s.a + 0.014)
    const tz = s.cz + face * (s.b + 0.014) * Math.pow(Math.max(0, Math.cos((r * Math.PI) / 2)), 0.7)
    const k = Math.max(0, Math.min(1, (-v - d.rise) / d.inseam))
    const wid = legWidth(d, k), dw = drawnLegWidth(d, k)
    const lr = Math.max(-1, Math.min(1, (Math.abs(u) - d.legOffset - dw / 2) / (dw / 2)))
    const g = legs[side](Math.min(y, crotchY - 0.02))
    const R = Math.max(g.r + 0.012, wid / Math.PI * 0.8)
    const lx = g.x + side * Math.sin((lr * Math.PI) / 2) * R
    const lz = g.z + face * Math.cos((lr * Math.PI) / 2) * R
    const w = sstep(d.rise * 0.72, d.rise * 1.06, -v)
    out[i * 3] = tx + (lx - tx) * w
    out[i * 3 + 1] = y
    out[i * 3 + 2] = tz + (lz - tz) * w
  }
  return out
}

/** 하의 허리단은 벨트로 고정된 것으로 보고 몸 표면에 붙인다. */
function pinWaist(sdf: Sdf, x: Float32Array, p: PatternMesh): Uint8Array {
  const pin = new Uint8Array(p.layer.length)
  const g = new Float64Array(3)
  for (let i = 0; i < pin.length; i++) {
    if (p.uv[i * 2 + 1] < -0.028) continue
    pin[i] = 1
    for (let it = 0; it < 12; it++) {
      const d = sampleSdf(sdf, x[i * 3], x[i * 3 + 1], x[i * 3 + 2]) - GAP
      if (Math.abs(d) < 0.0008 || d > 0.5) break
      gradSdf(sdf, x[i * 3], x[i * 3 + 1], x[i * 3 + 2], g)
      x[i * 3] -= g[0] * d; x[i * 3 + 2] -= g[2] * d
    }
  }
  return pin
}

// ------------------------------------------------------------------ 형태 풀이
function constraints(p: PatternMesh) {
  const { index, uv, layer, dims } = p
  const pos = (i: number, back: boolean, side: number): [number, number] => {
    let u = uv[i * 2], v = uv[i * 2 + 1]
    if (dims.kind === 'bottom' && v < -dims.rise * 0.86) {
      const k = Math.max(0, (-v - dims.rise) / dims.inseam)
      // 허벅지 여유분은 바깥이 아니라 안쪽(밑위 갈래)으로 넣는다
      const dw = drawnLegWidth(dims, k), outer = dims.legOffset + dw
      const ratio = 1 + (legWidth(dims, k) / dw - 1) * Math.max(0, Math.min(1, (-v / dims.rise - 0.86) / 0.14))
      u = (side || 1) * (outer - (outer - Math.abs(u)) * ratio)
    }
    // 바지 뒤판은 엉덩이 깊이만큼 밑위가 길다
    if (back && dims.kind === 'bottom') v += dims.backRise * Math.max(0, 1 - (Math.abs(u) / dims.hipHalf) ** 2) * Math.max(0, Math.min(1, 1 + v / dims.rise))
    return [u, v]
  }
  const sideOf = (...v: number[]) => Math.sign(v.reduce((acc, i) => acc + uv[i * 2], 0))
  const len = (a: number, b: number, back: boolean) => { const sd = sideOf(a, b), p1 = pos(a, back, sd), q = pos(b, back, sd); return Math.hypot(p1[0] - q[0], p1[1] - q[1]) }
  const edges = new Map<number, { a: number; b: number; opp: number[]; back: boolean[] }>()
  const n = layer.length
  for (let t = 0; t < index.length; t += 3) {
    const tri = [index[t], index[t + 1], index[t + 2]]
    const back = tri.some((i) => layer[i] === 1)
    for (let k = 0; k < 3; k++) {
      const a = tri[k], b = tri[(k + 1) % 3], c = tri[(k + 2) % 3]
      const key = Math.min(a, b) * n + Math.max(a, b)
      const e = edges.get(key)
      if (e) { e.opp.push(c); e.back.push(back) } else edges.set(key, { a, b, opp: [c], back: [back] })
    }
  }
  const E: number[] = [], EL: number[] = [], Bd: number[] = [], BL: number[] = []
  for (const e of edges.values()) {
    E.push(e.a, e.b); EL.push(len(e.a, e.b, e.back[0]))
    if (e.opp.length === 2) {
      const [c, d] = e.opp
      const same = e.back[0] === e.back[1]
      // 솔기(음수로 표시)도 접힌 채 서지 않도록 펼친 폭을 향해 편다
      Bd.push(c, d)
      if (same) BL.push(len(c, d, e.back[0]))
      else {
        const l = len(e.a, e.b, e.back[0]) || 1e-6
        const alt = (q: number, bk: boolean) => { const sd = sideOf(e.a, e.b, q), A = pos(e.a, bk, sd), B = pos(e.b, bk, sd), C = pos(q, bk, sd); return Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])) / l }
        BL.push(-(alt(c, e.back[0]) + alt(d, e.back[1])) * 0.8)
      }
    }
  }
  // 솔기선을 따라 한 칸 건너 이어서 물결치지 않게 한다
  const seamLineFrom = BL.length
  const line = new Map<number, number[]>()
  for (const e of edges.values()) if (e.back.length === 2 && e.back[0] !== e.back[1]) {
    for (const [a, b] of [[e.a, e.b], [e.b, e.a]]) line.set(a, [...(line.get(a) ?? []), b])
  }
  for (const [i, nb] of line) if (nb.length === 2) {
    Bd.push(nb[0], nb[1])
    const straight = len(i, nb[0], false) + len(i, nb[1], false), chord = len(nb[0], nb[1], false)
    BL.push(-Math.min(straight, chord * 1.0))
  }
  return { E: Uint32Array.from(E), EL: Float32Array.from(EL), B: Uint32Array.from(Bd), BL: Float32Array.from(BL), seamLineFrom, seamLine: [...line].filter(([, nb]) => nb.length === 2) }
}

function shuffleOrder(n: number) {
  // 고정 시드: 같은 입력이면 항상 같은 결과
  const o = Uint32Array.from({ length: n }, (_, i) => i)
  let s = 1234567
  for (let i = n - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff
    const j = s % (i + 1), t = o[i]
    o[i] = o[j]; o[j] = t
  }
  return o
}

type Constraints = ReturnType<typeof constraints>

const STEPS = 620
const DT = 1 / 420

function simulate(x: Float32Array, p: PatternMesh, sdf: Sdf, pin: Uint8Array | null, c0: Constraints, underWaistY?: number) {
  const { E, EL, B, BL, seamLineFrom } = c0
  const n = p.layer.length
  const prev = Float32Array.from(x), vel = new Float32Array(n * 3)
  const start = new Float32Array(EL.length)
  for (let e = 0; e < EL.length; e++) {
    const a = E[e * 2] * 3, b = E[e * 2 + 1] * 3
    start[e] = Math.hypot(x[a] - x[b], x[a + 1] - x[b + 1], x[a + 2] - x[b + 2])
  }
  const order = shuffleOrder(EL.length)
  const heavy = p.category === 'HOODIE' || p.category === 'OUTER' || p.category === 'PANTS'
  const bendK = heavy ? 0.1 : 0.035
  const g = new Float64Array(3)
  for (let step = 0; step < STEPS; step++) {
    const ramp = Math.min(1, step / (STEPS * 0.35))
    const damp = step < STEPS * 0.35 ? 0.9 : step < STEPS * 0.85 ? 0.992 : 0.95
    for (let i = 0; i < n * 3; i++) {
      prev[i] = x[i]
      vel[i] *= damp
    }
    for (let i = 0; i < n; i++) {
      if (pin?.[i]) continue
      vel[i * 3 + 1] -= 9.8 * DT * ramp
      for (let k = 0; k < 3; k++) x[i * 3 + k] += vel[i * 3 + k] * DT
    }
    for (let it = 0; it < 2; it++) {
      for (let q = 0; q < order.length; q++) {
        const e = order[q]
        const ia = E[e * 2], ib = E[e * 2 + 1], a = ia * 3, b = ib * 3
        const rest = start[e] + (EL[e] - start[e]) * ramp
        const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2]
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9
        const wa = pin?.[ia] ? 0 : 1, wb = pin?.[ib] ? 0 : 1
        if (wa + wb === 0) continue
        // 압축에는 약하게 저항해 주름이 생길 수 있게 한다
        const c = ((l - rest) / l / (wa + wb)) * (l > rest ? 0.95 : 0.6)
        x[a] += dx * c * wa; x[a + 1] += dy * c * wa; x[a + 2] += dz * c * wa
        x[b] -= dx * c * wb; x[b + 1] -= dy * c * wb; x[b + 2] -= dz * c * wb
      }
    }
    for (let e = 0; e < BL.length; e++) {
      const seam = BL[e] < 0, rest = Math.abs(BL[e])
      const ia = B[e * 2], ib = B[e * 2 + 1], a = ia * 3, b = ib * 3
      const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2]
      const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9
      const wa = pin?.[ia] ? 0 : 1, wb = pin?.[ib] ? 0 : 1
      if (wa + wb === 0) continue
      const c = ((l - rest) / l / (wa + wb)) * (seam ? (e >= seamLineFrom ? 0.4 : 0.1) : bendK)
      x[a] += dx * c * wa; x[a + 1] += dy * c * wa; x[a + 2] += dz * c * wa
      x[b] -= dx * c * wb; x[b + 1] -= dy * c * wb; x[b + 2] -= dz * c * wb
    }
    collide(x, n, sdf, g, pin, prev, 0.35, underWaistY)
    for (let i = 0; i < n * 3; i++) vel[i] = Math.max(-2.5, Math.min(2.5, (x[i] - prev[i]) / DT))
  }
}

function gapAt(y: number, underWaistY?: number) {
  return underWaistY === undefined ? GAP : GAP + 0.011 * sstep(underWaistY + 0.02, underWaistY - 0.015, y)
}

function collide(x: Float32Array, n: number, sdf: Sdf, g: Float64Array, pin: Uint8Array | null, prev: Float32Array | null, friction: number, underWaistY?: number) {
  for (let i = 0; i < n; i++) {
    if (pin?.[i]) continue
    const a = i * 3
    if (x[a + 1] < 0.012) x[a + 1] = 0.012
    const gap = gapAt(x[a + 1], underWaistY)
    const d = sampleSdf(sdf, x[a], x[a + 1], x[a + 2])
    if (d >= gap) continue
    gradSdf(sdf, x[a], x[a + 1], x[a + 2], g)
    const m = Math.min(gap - d, 0.02)
    x[a] += g[0] * m; x[a + 1] += g[1] * m; x[a + 2] += g[2] * m
    if (prev) {
      const mx = x[a] - prev[a], my = x[a + 1] - prev[a + 1], mz = x[a + 2] - prev[a + 2]
      const nn = mx * g[0] + my * g[1] + mz * g[2]
      x[a] -= (mx - nn * g[0]) * friction; x[a + 1] -= (my - nn * g[1]) * friction; x[a + 2] -= (mz - nn * g[2]) * friction
    }
  }
}

/** 삼각형 크기의 잔떨림만 지우고 몸 밖으로 한 번 더 밀어낸다. */
function relax(x: Float32Array, p: PatternMesh, sdf: Sdf, c0: Constraints, underWaistY?: number) {
  const n = p.layer.length
  const sum = new Float32Array(n * 3), cnt = new Uint16Array(n)
  const g = new Float64Array(3)
  const smooth = (k: number) => {
    sum.fill(0); cnt.fill(0)
    for (let t = 0; t < p.index.length; t += 3) for (let e = 0; e < 3; e++) {
      const a = p.index[t + e], b = p.index[t + ((e + 1) % 3)]
      for (let c = 0; c < 3; c++) { sum[a * 3 + c] += x[b * 3 + c]; sum[b * 3 + c] += x[a * 3 + c] }
      cnt[a]++; cnt[b]++
    }
    for (let i = 0; i < n; i++) {
      if (cnt[i] < 10) continue // 가장자리는 유지
      for (let c = 0; c < 3; c++) x[i * 3 + c] += (sum[i * 3 + c] / cnt[i] - x[i * 3 + c]) * k
    }
  }
  const along = () => {
    const src = Float32Array.from(x)
    for (const [i, [a, b]] of c0.seamLine) for (let k = 0; k < 3; k++) x[i * 3 + k] = src[i * 3 + k] * 0.4 + (src[a * 3 + k] + src[b * 3 + k]) * 0.3
  }
  smooth(0.45)
  for (let it = 0; it < 3; it++) { smooth(0.5); smooth(-0.52) }
  for (let it = 0; it < 6; it++) along()
  for (let it = 0; it < 4; it++) collide(x, n, sdf, g, null, null, 0, underWaistY)
}
