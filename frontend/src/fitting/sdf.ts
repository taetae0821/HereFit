import type { BodyAsset } from './bodyModel.ts'

/**
 * 몸 표면까지의 부호 있는 거리(바깥 +)를 격자에 저장한다.
 * 의류 정점이 몸 안으로 들어가면 기울기 방향으로 밀어내는 데 쓴다.
 */
export interface Sdf {
  data: Float32Array
  nx: number; ny: number; nz: number
  ox: number; oy: number; oz: number
  h: number
}
const BAND = 0.045

export function buildSdf(positions: Float32Array, normals: Float32Array, asset: BodyAsset, yMin: number, yMax: number, h = 0.011): Sdf {
  const { index } = asset
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
  for (let i = 0; i < positions.length; i += 3) {
    const y = positions[i + 1]
    if (y < yMin || y > yMax) continue
    x0 = Math.min(x0, positions[i]); x1 = Math.max(x1, positions[i])
    z0 = Math.min(z0, positions[i + 2]); z1 = Math.max(z1, positions[i + 2])
  }
  const pad = BAND + h
  const ox = x0 - pad, oy = yMin - pad, oz = z0 - pad
  const nx = Math.ceil((x1 - x0 + 2 * pad) / h) + 1
  const ny = Math.ceil((yMax - yMin + 2 * pad) / h) + 1
  const nz = Math.ceil((z1 - z0 + 2 * pad) / h) + 1
  const FAR = 1
  const data = new Float32Array(nx * ny * nz).fill(FAR)
  const q = new Float64Array(5)
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3
    const ay = positions[a + 1], by = positions[b + 1], cy = positions[c + 1]
    const lo = Math.min(ay, by, cy), hi = Math.max(ay, by, cy)
    if (hi < yMin - pad || lo > yMax + pad) continue
    const ax = positions[a], bx = positions[b], cx = positions[c]
    const az = positions[a + 2], bz = positions[b + 2], cz = positions[c + 2]
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - BAND - ox) / h)), i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) + BAND - ox) / h))
    const j0 = Math.max(0, Math.floor((lo - BAND - oy) / h)), j1 = Math.min(ny - 1, Math.ceil((hi + BAND - oy) / h))
    const k0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - BAND - oz) / h)), k1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz, cz) + BAND - oz) / h))
    // 삼각형 평면에서 먼 칸은 빠르게 건너뛴다
    let fx = (by - ay) * (cz - az) - (bz - az) * (cy - ay)
    let fy = (bz - az) * (cx - ax) - (bx - ax) * (cz - az)
    let fz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
    const fl = Math.hypot(fx, fy, fz)
    if (fl < 1e-12) continue
    fx /= fl; fy /= fl; fz /= fl
    for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) {
      const px = ox + i * h, py = oy + j * h, pz = oz + k * h
      const pd = (px - ax) * fx + (py - ay) * fy + (pz - az) * fz
      const id = i + nx * (k + nz * j)
      const cur = Math.abs(data[id])
      if (Math.abs(pd) >= Math.min(cur, BAND)) continue
      closest(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz, q)
      const d = Math.hypot(px - q[0], py - q[1], pz - q[2])
      if (d >= cur || d > BAND) continue
      const u = q[3], v = q[4], w = 1 - u - v
      const nxv = normals[a] * w + normals[b] * u + normals[c] * v
      const nyv = normals[a + 1] * w + normals[b + 1] * u + normals[c + 1] * v
      const nzv = normals[a + 2] * w + normals[b + 2] * u + normals[c + 2] * v
      data[id] = (px - q[0]) * nxv + (py - q[1]) * nyv + (pz - q[2]) * nzv >= 0 ? d : -d
    }
  }
  fillInterior(data, nx, ny, nz, h, FAR)
  return { data, nx, ny, nz, ox, oy, oz, h }
}

/** 표면 띠 바깥의 빈 칸을 채운다: 외부는 +, 내부는 거리 전파로 음수. */
function fillInterior(d: Float32Array, nx: number, ny: number, nz: number, h: number, FAR: number) {
  const pass = (fwd: boolean) => {
    const n = d.length
    for (let s = 0; s < n; s++) {
      const id = fwd ? s : n - 1 - s
      if (d[id] !== FAR) continue
      const i = id % nx, r = (id - i) / nx, k = r % nz, j = (r - k) / nz
      let best = -Infinity
      const see = (o: number) => { if (d[o] < 0) best = Math.max(best, d[o] - h) }
      if (i > 0) see(id - 1)
      if (i < nx - 1) see(id + 1)
      if (k > 0) see(id - nx)
      if (k < nz - 1) see(id + nx)
      if (j > 0) see(id - nx * nz)
      if (j < ny - 1) see(id + nx * nz)
      if (best > -Infinity) d[id] = best
    }
  }
  pass(true)
  pass(false)
}

/** 점에서 가장 가까운 삼각형 위의 점 (Ericson, Real-Time Collision Detection). q = [x,y,z,u,v] */
function closest(px: number, py: number, pz: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, q: Float64Array) {
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az
  const apx = px - ax, apy = py - ay, apz = pz - az
  const set = (u: number, v: number) => {
    q[0] = ax + abx * u + acx * v; q[1] = ay + aby * u + acy * v; q[2] = az + abz * u + acz * v; q[3] = u; q[4] = v
  }
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz
  if (d1 <= 0 && d2 <= 0) return set(0, 0)
  const bpx = px - bx, bpy = py - by, bpz = pz - bz
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz
  if (d3 >= 0 && d4 <= d3) return set(1, 0)
  const vc = d1 * d4 - d3 * d2
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return set(d1 / (d1 - d3), 0)
  const cpx = px - cx, cpy = py - cy, cpz = pz - cz
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz
  if (d6 >= 0 && d5 <= d6) return set(0, 1)
  const vb = d5 * d2 - d1 * d6
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return set(0, d2 / (d2 - d6))
  const va = d3 * d6 - d5 * d4
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return set(1 - w, w) }
  const den = 1 / (va + vb + vc)
  return set(vb * den, vc * den)
}

export function sampleSdf(s: Sdf, x: number, y: number, z: number): number {
  const fx = (x - s.ox) / s.h, fy = (y - s.oy) / s.h, fz = (z - s.oz) / s.h
  const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz)
  if (i < 0 || j < 0 || k < 0 || i >= s.nx - 1 || j >= s.ny - 1 || k >= s.nz - 1) return 1
  const u = fx - i, v = fy - j, w = fz - k
  const d = s.data, sx = 1, sz = s.nx, sy = s.nx * s.nz
  const o = i + sz * k + sy * j
  const a = (d[o] * (1 - u) + d[o + sx] * u) * (1 - w) + (d[o + sz] * (1 - u) + d[o + sz + sx] * u) * w
  const b = (d[o + sy] * (1 - u) + d[o + sy + sx] * u) * (1 - w) + (d[o + sy + sz] * (1 - u) + d[o + sy + sz + sx] * u) * w
  return a * (1 - v) + b * v
}

const G = 0.006
export function gradSdf(s: Sdf, x: number, y: number, z: number, out: Float64Array) {
  out[0] = sampleSdf(s, x + G, y, z) - sampleSdf(s, x - G, y, z)
  out[1] = sampleSdf(s, x, y + G, z) - sampleSdf(s, x, y - G, z)
  out[2] = sampleSdf(s, x, y, z + G) - sampleSdf(s, x, y, z - G)
  const l = Math.hypot(out[0], out[1], out[2])
  if (l < 1e-9) { out[0] = 0; out[1] = 0; out[2] = 0; return }
  out[0] /= l; out[1] /= l; out[2] /= l
}
