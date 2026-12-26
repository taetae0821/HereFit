import { beforeAll, describe, expect, it } from 'vitest'
import { solveBody, type BodyAsset } from '../src/fitting/bodyModel.ts'
import { bodySdf } from '../src/fitting/drape.ts'
import { buildGarment, type GarmentGeometry } from '../src/fitting/garment.ts'
import { sampleSdf, type Sdf } from '../src/fitting/sdf.ts'
import type { Category, GarmentSpec } from '../src/fitting/types.ts'
import { loadAsset } from './loadAsset.ts'

const M: GarmentSpec = { shoulder: 48, chestFlat: 54, length: 70, sleeve: 22 }
const L: GarmentSpec = { shoulder: 51, chestFlat: 57, length: 73, sleeve: 23 }
let asset: BodyAsset, body: Float32Array, sdf: Sdf
beforeAll(async () => {
  asset = await loadAsset()
  body = solveBody(asset, { height: 175, shoulder: 45, chest: 96, waist: 82, hip: 96, arm: 58, inseam: 78 }).positions
  sdf = bodySdf(asset, body)
})
const fit = (c: Category, s: GarmentSpec) => buildGarment(asset, body, sdf, c, s)
const minY = (g: GarmentGeometry) => { let m = 9; for (let i = 1; i < g.positions.length; i += 3) m = Math.min(m, g.positions[i]); return m }
const inside = (g: GarmentGeometry) => {
  let n = 0
  for (let i = 0; i < g.positions.length; i += 3) if (sampleSdf(sdf, g.positions[i], g.positions[i + 1], g.positions[i + 2]) < 0) n++
  return n / (g.positions.length / 3)
}

describe('의류 드레이프', () => {
  it('총장이 긴 사이즈는 밑단이 실제로 더 내려온다', () => {
    const d = (minY(fit('TSHIRT', M)) - minY(fit('TSHIRT', L))) * 100
    expect(d).toBeGreaterThan(1.5)
    expect(d).toBeLessThan(5)
  })
  it('같은 입력이면 같은 결과', () => {
    expect(fit('TSHIRT', M).positions).toEqual(fit('TSHIRT', M).positions)
  })
  it.each<[Category, GarmentSpec]>([
    ['TSHIRT', M],
    ['LONG_SLEEVE', { ...M, sleeve: 59 }],
    ['HOODIE', { shoulder: 56, chestFlat: 62, length: 70, sleeve: 58 }],
    ['SHIRT', { shoulder: 49, chestFlat: 57, length: 74, sleeve: 60 }],
    ['OUTER', { shoulder: 50, chestFlat: 61, length: 68, sleeve: 60 }],
    ['PANTS', { waistFlat: 40, hipFlat: 54, thighFlat: 32, rise: 30, inseam: 74, hemFlat: 23 }],
  ])('%s: 유효한 메시이고 몸 안으로 파고든 정점이 1%% 미만', (c, s) => {
    const g = fit(c, s)
    expect(g.positions.every(Number.isFinite)).toBe(true)
    expect(inside(g)).toBeLessThan(0.01)
  })
})
