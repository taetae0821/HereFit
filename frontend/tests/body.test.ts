import { beforeAll, describe, expect, it } from 'vitest'
import { solveBody, type BodyAsset } from '../src/fitting/bodyModel.ts'
import { MEASUREMENT_KEYS, type Measurements } from '../src/fitting/types.ts'
import { loadAsset } from './loadAsset.ts'

const REF: Measurements = { height: 172, shoulder: 43, chest: 94, waist: 80, hip: 95, arm: 56, inseam: 77 }
let asset: BodyAsset
beforeAll(async () => { asset = await loadAsset() })

describe('치수 → 아바타', () => {
  it.each<[string, Measurements]>([
    ['기본', REF],
    ['작은 체격', { height: 150, shoulder: 34, chest: 72, waist: 58, hip: 80, arm: 46, inseam: 66 }],
    ['큰 체격', { height: 200, shoulder: 56, chest: 130, waist: 120, hip: 125, arm: 70, inseam: 95 }],
    ['허리가 큰 체형', { height: 170, shoulder: 44, chest: 120, waist: 115, hip: 118, arm: 56, inseam: 74 }],
  ])('%s: 메시 실측값이 입력과 0.2cm 이내', (_, m) => {
    const r = solveBody(asset, m)
    for (const k of MEASUREMENT_KEYS) expect(Math.abs(r.measured[k] - m[k]), k).toBeLessThan(0.2)
  })

  it.each(MEASUREMENT_KEYS)('%s 하나만 바꿔도 메시가 그만큼 변하고 나머지는 유지된다', (key) => {
    const r = solveBody(asset, { ...REF, [key]: REF[key] + 3 })
    for (const k of MEASUREMENT_KEYS) expect(r.measured[k], k).toBeCloseTo(REF[k] + (k === key ? 3 : 0), 0)
    const base = solveBody(asset, REF)
    let moved = 0
    for (let i = 0; i < base.positions.length; i++) moved = Math.max(moved, Math.abs(base.positions[i] - r.positions[i]))
    expect(moved).toBeGreaterThan(0.002)
  })
})
