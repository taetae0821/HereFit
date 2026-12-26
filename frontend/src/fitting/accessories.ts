import type { PatternMesh } from './pattern.ts'
import { sampleSdf, gradSdf, type Sdf } from './sdf.ts'

/** 목둘레 고리에서 이어지는 부속(시보리, 셔츠 칼라, 스탠드 칼라, 후드)을 만든다. */
export interface PartMesh { positions: number[]; index: number[] }

type V3 = [number, number, number]

export function neckPart(p: PatternMesh, x: Float32Array, sdf: Sdf): PartMesh | null {
  if (p.kind !== 'top') return null
  const m = p.ring.length
  const inRing = new Set<number>(p.ring)
  // 고리 바깥 이웃을 이용해 옷 표면이 목 쪽으로 이어지는 방향을 구한다
  const nb = new Map<number, { s: V3; n: number }>()
  for (let t = 0; t < p.index.length; t += 3) for (let k = 0; k < 3; k++) {
    const a = p.index[t + k]
    if (!inRing.has(a)) continue
    for (let q = 1; q < 3; q++) {
      const b = p.index[t + ((k + q) % 3)]
      if (inRing.has(b)) continue
      const e = nb.get(a) ?? { s: [0, 0, 0], n: 0 }
      for (let c = 0; c < 3; c++) e.s[c] += x[b * 3 + c]
      e.n++
      nb.set(a, e)
    }
  }
  const pos: V3[] = [], dir: V3[] = []
  const cen: V3 = [0, 0, 0]
  for (const i of p.ring) for (let c = 0; c < 3; c++) cen[c] += x[i * 3 + c] / m
  for (const i of p.ring) {
    const a: V3 = [x[i * 3], x[i * 3 + 1], x[i * 3 + 2]]
    const e = nb.get(i)
    const d: V3 = e ? [a[0] - e.s[0] / e.n, a[1] - e.s[1] / e.n, a[2] - e.s[2] / e.n] : [cen[0] - a[0], 0.02, cen[2] - a[2]]
    pos.push(a)
    dir.push(unit(d))
  }
  smoothRing(dir, 6)
  smoothRing(pos, 1)
  dir.forEach((d, i) => { dir[i] = unit(d) })
  const out = pos.map((a): V3 => unit([a[0] - cen[0], 0, a[2] - cen[2]]))
  // 0 앞 중심, 1 뒤 중심
  const back = pos.map((a) => 0.5 - 0.5 * Math.cos(Math.atan2(Math.abs(a[0] - cen[0]), a[2] - cen[2])))

  const rows: V3[][] = []
  const row = (f: (i: number) => V3) => rows.push(pos.map((_, i) => f(i)))
  const along = (i: number, d: number, o = 0): V3 => {
    const a = pos[i], u = dir[i], n = out[i]
    return [a[0] + u[0] * d + n[0] * o, a[1] + u[1] * d, a[2] + u[2] * d + n[2] * o]
  }
  const push = (v: V3, gap: number): V3 => {
    const g = new Float64Array(3)
    for (let it = 0; it < 4; it++) {
      const d = sampleSdf(sdf, v[0], v[1], v[2])
      if (d >= gap) break
      gradSdf(sdf, v[0], v[1], v[2], g)
      v = [v[0] + g[0] * (gap - d), v[1] + g[1] * (gap - d), v[2] + g[2] * (gap - d)]
    }
    return v
  }

  if (p.category === 'TSHIRT' || p.category === 'LONG_SLEEVE') {
    const w = 0.019
    row((i) => along(i, -0.002, 0.0012))
    row((i) => push(along(i, 0.001, 0.0022), 0.006))
    row((i) => push(along(i, w * 0.5, 0.0024), 0.006))
    row((i) => push(along(i, w, 0.0016), 0.0055))
    row((i) => push(along(i, w + 0.0008, 0), 0.004))
    row((i) => push(along(i, w * 0.5, -0.001), 0.0025))
  } else if (p.category === 'OUTER') {
    const up = (i: number, h: number, o: number): V3 => {
      const a = pos[i], u = dir[i], n = out[i]
      const f = Math.min(1, h / 0.02)
      return [a[0] + u[0] * 0.012 * f + n[0] * o, a[1] + h + u[1] * 0.006 * f, a[2] + u[2] * 0.012 * f + n[2] * o]
    }
    row((i) => along(i, -0.002, 0.002))
    for (const h of [0.004, 0.015, 0.03, 0.044, 0.05]) row((i) => push(up(i, h, 0.004), 0.012))
    for (const h of [0.049, 0.03, 0.01]) row((i) => push(up(i, h, -0.003), 0.007))
  } else if (p.category === 'SHIRT') {
    const front = (i: number) => 1 - back[i]
    const stand = (i: number, h: number, o: number): V3 => {
      const a = pos[i], u = dir[i], n = out[i]
      const f = Math.min(1, h / 0.02)
      return [a[0] + u[0] * 0.01 * f + n[0] * o, a[1] + h, a[2] + u[2] * 0.01 * f + n[2] * o]
    }
    row((i) => along(i, -0.002, 0.0015))
    for (const h of [0.006, 0.02, 0.031]) row((i) => push(stand(i, h * (1 - front(i) ** 6 * 0.35), 0.002), 0.009))
    const leaf = 5
    for (let k = 1; k <= leaf; k++) {
      row((i) => {
        const f = front(i), t = k / leaf
        const h0 = 0.031 * (1 - f ** 6 * 0.35)
        const fall = (0.04 + 0.028 * f ** 3) * t
        const spread = 0.006 + 0.012 * Math.sin(t * Math.PI * 0.5) + 0.012 * t * f
        const v = stand(i, h0 + 0.003 * Math.sin(t * Math.PI) - fall, spread)
        // 앞 중심을 벌려 V자 깃을 만든다
        v[0] += (i < m / 2 ? 1 : -1) * (0.012 + 0.024 * t) * f ** 8
        return push(v, 0.017)
      })
    }
  } else if (p.category === 'HOODIE') {
    // 등 뒤로 내려놓은 후드: 단면이 앞에서 얇고 뒤에서 두꺼운 고리
    const prof: [number, number][] = [[0, 0], [0.1, 0.42], [0.3, 0.78], [0.55, 0.95], [0.85, 0.85], [1.05, 0.5], [1.08, 0], [1.0, -0.55], [0.8, -1.05], [0.5, -1.3], [0.22, -1.15], [0.12, -0.7]]
    const NP = 26
    for (let k = 0; k < NP; k++) {
      const [o, h] = spline(prof, (k / (NP - 1)) * (prof.length - 1))
      row((i) => {
        const b = back[i], s = b * b * (3 - 2 * b)
        const width = 0.022 + 0.07 * s ** 1.8
        const hh = h > 0 ? h * (0.026 + 0.03 * s) : h * (0.01 + 0.125 * s ** 2.2)
        const a = pos[i], n = out[i]
        // 뒤쪽은 중심으로 모이는 자루 모양
        const pinch = 1 - 0.18 * s * Math.max(0, -h)
        return push([(a[0] + n[0] * o * width) * pinch, a[1] + hh, a[2] + n[2] * o * width], 0.012 + 0.01 * o)
      })
    }
  }
  const positions: number[] = [], index: number[] = []
  for (const r of rows) for (const v of r) positions.push(...v)
  // 셔츠·아우터는 앞 중심이 열려 있다
  const open = p.category === 'SHIRT'
  const flip = p.category === 'SHIRT' || p.category === 'HOODIE'
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < m; i++) {
    if (open && i === m - 1) continue
    const j = (i + 1) % m
    const a = r * m + i, b = r * m + j, c = a + m, d = b + m
    // 겉면이 바깥을 향하도록: 접어 내린 칼라와 후드는 감는 방향이 반대다
    if (flip) index.push(a, c, b, b, c, d)
    else index.push(a, b, c, b, d, c)
  }
  if (p.category === 'HOODIE') for (const sx of [1, -1]) cord(positions, index, pos, out, sx, sdf)
  return { positions, index }
}

/** 후드 스트링 */
function cord(positions: number[], index: number[], ring: V3[], out: V3[], sx: number, sdf: Sdf) {
  let i0 = 0, best = Infinity
  ring.forEach((a, i) => { const d = Math.abs(a[0] - sx * 0.032) + (a[2] < 0 ? 1 : 0); if (d < best) { best = d; i0 = i } })
  const s = ring[i0], n = out[i0]
  const SEG = 18, R = 0.0026, K = 6, base = positions.length / 3
  for (let q = 0; q <= SEG; q++) {
    const t = q / SEG
    let c: V3 = [s[0] + sx * 0.006 * t, s[1] + 0.006 - t * 0.17, s[2] + n[2] * 0.026 * (1 - t) + 0.012]
    for (let z = 0; z < 40 && sampleSdf(sdf, ...c) < 0.03; z++) c = [c[0], c[1], c[2] + 0.002]
    while (q > 2 && sampleSdf(sdf, ...c) > 0.034 && c[2] > s[2] - 0.02) c = [c[0], c[1], c[2] - 0.002]
    for (let k = 0; k < K; k++) {
      const a = (k / K) * Math.PI * 2, r = q >= SEG - 2 ? R * 1.35 : R
      positions.push(c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r)
    }
  }
  for (let q = 0; q < SEG; q++) for (let k = 0; k < K; k++) {
    const a = base + q * K + k, b = base + q * K + ((k + 1) % K)
    index.push(a, a + K, b, b, a + K, b + K)
  }
}

const unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l] }
function smoothRing(a: V3[], times: number) {
  const m = a.length
  for (let t = 0; t < times; t++) {
    const c = a.map((v) => [...v] as V3)
    for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) a[i][k] = c[i][k] * 0.5 + (c[(i + 1) % m][k] + c[(i + m - 1) % m][k]) * 0.25
  }
}
function spline(p: [number, number][], t: number): [number, number] {
  const i = Math.min(p.length - 2, Math.floor(t)), f = t - i
  const P = (k: number) => p[Math.max(0, Math.min(p.length - 1, k))]
  const c = (a: number, b: number, d: number, e: number) => 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f * f * f)
  return [c(P(i - 1)[0], P(i)[0], P(i + 1)[0], P(i + 2)[0]), c(P(i - 1)[1], P(i)[1], P(i + 1)[1], P(i + 2)[1])]
}
