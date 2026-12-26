import { computeNormals, type BodyAsset } from './bodyModel.ts'
import { neckPart } from './accessories.ts'
import { drape } from './drape.ts'
import { ZONES, buildPattern, topCorners, type PatternMesh } from './pattern.ts'
import type { Sdf } from './sdf.ts'
import type { Category, GarmentSpec } from './types.ts'

/** 렌더링용 의류 메시. 솔기에서 앞/뒤판의 텍스처 좌표를 분리해 둔다. */
export interface GarmentGeometry {
  positions: Float32Array
  normals: Float32Array
  uvs: Float32Array
  zones: Float32Array
  index: Uint32Array
}
/** 텍스처 한 장에 앞판(왼쪽)·뒤판(오른쪽)을 나눠 담는 배치. 패턴 좌표(m) → uv */
export interface Atlas { u0: number; v0: number; width: number; height: number }

export function atlasOf(p: PatternMesh): Atlas {
  let u = 0, v = 0
  for (let i = 0; i < p.uv.length; i += 2) { u = Math.max(u, Math.abs(p.uv[i])); v = Math.max(v, -p.uv[i + 1]) }
  return { u0: u + 0.01, v0: 0.01, width: 2 * (u + 0.01), height: v + 0.02 }
}

export function buildGarment(asset: BodyAsset, body: Float32Array, sdf: Sdf, category: Category, spec: GarmentSpec, underWaistY?: number): GarmentGeometry {
  const pattern = buildPattern(category, spec)
  const r = drape({ asset, positions: body, pattern, sdf, underWaistY })
  const at = atlasOf(pattern)
  const n = pattern.layer.length, Z = ZONES.length
  const pos = [...r.positions], nor = [...r.normals], uv: number[] = [], zone = [...pattern.zones]
  const uvOf = (i: number, back: boolean) => {
    const u = (pattern.uv[i * 2] + at.u0) / at.width
    // 뒤판은 뒤에서 본 모습 그대로 놓이도록 좌우를 뒤집는다
    return [back ? 0.5 + (1 - u) / 2 : u / 2, 1 - (at.v0 - pattern.uv[i * 2 + 1]) / at.height]
  }
  for (let i = 0; i < n; i++) uv.push(...uvOf(i, pattern.layer[i] === 1))
  const twin = new Map<number, number>()
  const index: number[] = []
  for (let t = 0; t < pattern.index.length; t += 3) {
    const tri = [pattern.index[t], pattern.index[t + 1], pattern.index[t + 2]]
    const back = tri.some((i) => pattern.layer[i] === 1) || (tri.every((i) => pattern.layer[i] === 2) && isBackTri(pattern, tri))
    for (const i of tri) {
      if (!back || pattern.layer[i] !== 2) { index.push(i); continue }
      let d = twin.get(i)
      if (d === undefined) {
        d = pos.length / 3
        for (let k = 0; k < 3; k++) { pos.push(pos[i * 3 + k]); nor.push(nor[i * 3 + k]) }
        for (let k = 0; k < Z; k++) zone.push(zone[i * Z + k])
        uv.push(...uvOf(i, true))
        twin.set(i, d)
      }
      index.push(d)
    }
  }
  const part = neckPart(pattern, r.positions, sdf)
  if (part) {
    const off = pos.length / 3
    const pn = computeNormals(Float32Array.from(part.positions), part.index)
    for (let i = 0; i < part.positions.length / 3; i++) {
      pos.push(part.positions[i * 3], part.positions[i * 3 + 1], part.positions[i * 3 + 2])
      nor.push(pn[i * 3], pn[i * 3 + 1], pn[i * 3 + 2])
      // 부속은 텍스처의 무늬 없는 구석을 쓴다
      uv.push(0.004, 0.004)
      for (let k = 0; k < Z; k++) zone.push(0)
    }
    for (const i of part.index) index.push(i + off)
  }
  return {
    positions: Float32Array.from(pos), normals: Float32Array.from(nor), uvs: Float32Array.from(uv),
    zones: Float32Array.from(zone), index: Uint32Array.from(index),
  }
}
/** 솔기 정점만으로 된 삼각형의 앞/뒤는 감긴 방향으로 구분한다. */
function isBackTri(p: PatternMesh, t: number[]) {
  const [a, b, c] = t.map((i) => [p.uv[i * 2], p.uv[i * 2 + 1]])
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0
}

export { buildPattern, topCorners }
