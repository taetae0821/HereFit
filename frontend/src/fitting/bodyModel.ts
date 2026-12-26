import { MEASUREMENT_KEYS, type Measurements } from './types.ts'

/**
 * 치수 → 3D 바디 변환.
 *
 * morph target 하나를 치수 하나에 대충 연결하는 대신, 변형된 메시를 실제로 재고(measureBody)
 * 그 값이 입력 치수와 같아지도록 morph 가중치를 역산한다(solveBody).
 * 따라서 화면의 아바타는 "입력값에 맞춰 측정되는" 메시이며, 남은 오차도 그대로 알 수 있다.
 */
export interface BodyAsset {
  /** rest pose 정점(m), 바닥 y=0, 정면 +z */
  base: Float32Array
  index: Uint16Array | Uint32Array
  /** 0 몸통, 1 왼팔, 2 오른팔, 3 머리, 4 다리 */
  region: Uint8Array
  /** `${param}_inc` / `${param}_dec` */
  targets: Record<string, Float32Array>
  landmarks: Record<LandmarkKey, number>
}
export const LANDMARK_KEYS = [
  'acromionL', 'acromionR', 'elbowL', 'elbowR', 'wristL', 'wristR', 'crotch',
  'chestBack', 'chestFront', 'waist', 'hip', 'neckBack', 'neckFront',
] as const
export type LandmarkKey = (typeof LANDMARK_KEYS)[number]

/** GLB가 제공해야 하는 변형 파라미터. 모델을 교체할 때도 이 이름만 맞추면 된다. */
export const BODY_PARAMS = ['mass', 'chest', 'waist', 'hip', 'shoulder', 'arm', 'leg', 'torso'] as const
export type BodyParams = number[]

export interface SolvedBody {
  positions: Float32Array
  measured: Measurements
  params: BodyParams
  /** 입력값과 메시 실측값의 최대 차이(cm) */
  maxErrorCm: number
}

/** 전체 배율(키) + morph 가중치로 정점 위치를 만든다. */
export function blendBody(asset: BodyAsset, params: BodyParams, scale: number, out?: Float32Array): Float32Array {
  const { base, targets } = asset
  const p = out ?? new Float32Array(base.length)
  p.set(base)
  BODY_PARAMS.forEach((name, k) => {
    const w = params[k]
    if (Math.abs(w) < 1e-5) return
    const t = targets[`${name}_${w > 0 ? 'inc' : 'dec'}`]
    const a = Math.abs(w)
    for (let i = 0; i < p.length; i++) p[i] += t[i] * a
  })
  let minY = Infinity
  for (let i = 1; i < p.length; i += 3) if (p[i] < minY) minY = p[i]
  for (let i = 0; i < p.length; i += 3) {
    p[i] *= scale
    p[i + 1] = (p[i + 1] - minY) * scale
    p[i + 2] *= scale
  }
  return p
}

/** 높이 y에서 몸통(팔 제외) 단면의 볼록껍질 둘레. 줄자를 감아 재는 방식과 같다. (m) */
export function girthAt(asset: BodyAsset, p: Float32Array, y: number): number {
  return hullPerimeter(slicePoints(asset, p, y))
}

export function slicePoints(asset: BodyAsset, p: Float32Array, y: number): [number, number][] {
  const { index, region } = asset
  const pts: [number, number][] = []
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t], b = index[t + 1], c = index[t + 2]
    const ya = p[a * 3 + 1] - y, yb = p[b * 3 + 1] - y, yc = p[c * 3 + 1] - y
    if ((ya > 0 && yb > 0 && yc > 0) || (ya < 0 && yb < 0 && yc < 0)) continue
    const ra = region[a], rb = region[b], rc = region[c]
    if (ra === 1 || ra === 2 || rb === 1 || rb === 2 || rc === 1 || rc === 2) continue
    cut(p, a, b, ya, yb, pts)
    cut(p, b, c, yb, yc, pts)
    cut(p, c, a, yc, ya, pts)
  }
  return pts
}
function cut(p: Float32Array, a: number, b: number, ya: number, yb: number, out: [number, number][]) {
  if (ya > 0 === yb > 0) return
  const t = ya / (ya - yb)
  out.push([p[a * 3] + (p[b * 3] - p[a * 3]) * t, p[a * 3 + 2] + (p[b * 3 + 2] - p[a * 3 + 2]) * t])
}
function hullPerimeter(pts: [number, number][]): number {
  if (pts.length < 3) return 0
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: [number, number][]) => {
    const h: [number, number][] = []
    for (const q of list) {
      while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop()
      h.push(q)
    }
    return h
  }
  const lo = half(pts), up = half([...pts].reverse())
  const hull = [...lo.slice(0, -1), ...up.slice(0, -1)]
  let len = 0
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length]
    len += Math.hypot(a[0] - b[0], a[1] - b[1])
  }
  return len
}

const dist = (p: Float32Array, a: number, b: number) =>
  Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2])

/** 현재 메시를 재서 cm로 돌려준다. */
export function measureBody(asset: BodyAsset, p: Float32Array): Measurements {
  const L = asset.landmarks
  let top = 0
  for (let i = 1; i < p.length; i += 3) if (p[i] > top) top = p[i]
  const y = (k: LandmarkKey) => p[L[k] * 3 + 1]
  const arm = (s: 'L' | 'R') => dist(p, L[`acromion${s}`], L[`elbow${s}`]) + dist(p, L[`elbow${s}`], L[`wrist${s}`])
  return {
    height: top * 100,
    shoulder: dist(p, L.acromionL, L.acromionR) * 100,
    chest: girthAt(asset, p, (y('chestBack') + y('chestFront')) / 2) * 100,
    waist: girthAt(asset, p, y('waist')) * 100,
    hip: girthAt(asset, p, y('hip')) * 100,
    arm: ((arm('L') + arm('R')) / 2) * 100,
    inseam: y('crotch') * 100,
  }
}

/** 값이 클수록 해당 변형을 아껴 쓴다. 전신 체격(mass)을 먼저 쓰고 부위별 변형으로 보정한다. */
const COST = [1, 1.5, 1.5, 1.5, 1.2, 1, 1, 1]
const LIMIT = [1.6, 3, 3, 3, 3, 3, 3, 3]

/**
 * 최소 노름 Gauss–Newton. 미지수(8) > 치수(6)이므로 가장 적게 변형하는 해를 고른다.
 * 키는 배율로 처리하고, 다리/몸통 길이 변화로 생기는 키 차이는 같은 풀이에서 상쇄한다.
 */
export function solveBody(asset: BodyAsset, target: Measurements, start?: BodyParams): SolvedBody {
  const refHeight = heightOf(asset)
  const scale = target.height / refHeight
  const n = BODY_PARAMS.length
  const buf = new Float32Array(asset.base.length)
  const goal = MEASUREMENT_KEYS.map((k) => target[k])
  const evalAt = (x: number[]) => {
    const m = measureBody(asset, blendBody(asset, x, scale, buf))
    return MEASUREMENT_KEYS.map((k) => m[k])
  }
  let x = start ? [...start] : new Array(n).fill(0)
  let f = evalAt(x)
  let best = { x, err: maxErr(f, goal) }
  for (let it = 0; it < 14 && best.err > 0.05; it++) {
    const J = goal.map(() => new Array(n).fill(0))
    for (let k = 0; k < n; k++) {
      // 증가/감소 타깃의 모양이 다르므로 현재 부호 방향으로 미분한다
      const h = x[k] >= 0 ? 0.08 : -0.08
      const xh = [...x]
      xh[k] += h
      const fh = evalAt(xh)
      for (let i = 0; i < goal.length; i++) J[i][k] = (fh[i] - f[i]) / h
    }
    // x_new = argmin |C x|  s.t.  J(x_new - x) = goal - f
    // 한계에 닿은 파라미터는 고정하고 나머지로 다시 푼다.
    const pinned = new Map<number, number>()
    let s: number[] = []
    for (let round = 0; round < 4; round++) {
      const w = COST.map((c, k) => (pinned.has(k) ? 0 : 1 / (c * c)))
      const r = goal.map((g, i) => g - f[i] + J[i].reduce((acc, j, k) => acc + j * (x[k] - (pinned.get(k) ?? 0)), 0))
      const A = goal.map((_, i) => goal.map((__, j) => {
        let acc = i === j ? 1e-3 : 0
        for (let k = 0; k < n; k++) acc += J[i][k] * J[j][k] * w[k]
        return acc
      }))
      const lam = solveLinear(A, r)
      s = x.map((_, k) => pinned.get(k) ?? w[k] * goal.reduce((acc, __, i) => acc + J[i][k] * lam[i], 0))
      const over = s.findIndex((v, k) => !pinned.has(k) && Math.abs(v) > LIMIT[k])
      if (over < 0) break
      pinned.set(over, Math.sign(s[over]) * LIMIT[over])
    }
    const xn = x.map((xk, k) => xk + Math.max(-0.9, Math.min(0.9, s[k] - xk)))
    x = xn
    f = evalAt(x)
    const err = maxErr(f, goal)
    if (err < best.err) best = { x, err }
  }
  const positions = blendBody(asset, best.x, scale)
  const measured = measureBody(asset, positions)
  return { positions, measured, params: best.x, maxErrorCm: best.err }
}

const maxErr = (a: number[], b: number[]) => a.reduce((m, v, i) => Math.max(m, Math.abs(v - b[i])), 0)

const heightCache = new WeakMap<BodyAsset, number>()
function heightOf(asset: BodyAsset): number {
  let h = heightCache.get(asset)
  if (!h) {
    h = measureBody(asset, blendBody(asset, BODY_PARAMS.map(() => 0), 1)).height
    heightCache.set(asset, h)
  }
  return h
}

function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length
  const M = A.map((r, i) => [...r, b[i]])
  for (let c = 0; c < n; c++) {
    let p = c
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r
    ;[M[c], M[p]] = [M[p], M[c]]
    const d = M[c][c] || 1e-9
    for (let r = 0; r < n; r++) {
      if (r === c) continue
      const k = M[r][c] / d
      for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]
    }
  }
  return M.map((r, i) => r[n] / (r[i] || 1e-9))
}

export function computeNormals(p: Float32Array, index: ArrayLike<number>, out?: Float32Array): Float32Array {
  const n = out ?? new Float32Array(p.length)
  n.fill(0)
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2]
    const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    n[a] += x; n[a + 1] += y; n[a + 2] += z
    n[b] += x; n[b + 1] += y; n[b + 2] += z
    n[c] += x; n[c + 1] += y; n[c + 2] += z
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1
    n[i] /= l; n[i + 1] /= l; n[i + 2] /= l
  }
  return n
}
