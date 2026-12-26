import type { GarmentLook } from './meshes.tsx'
import type { Measurements } from './types.ts'

/** 피팅할 상품이 상의면 하의를, 하의면 상의를 참고용으로 입힌다. 상품이 아니며 추천에도 쓰지 않는다. */
export const neutralBottom = (m: Measurements): GarmentLook => ({
  category: 'PANTS',
  color: '#55575c',
  spec: { waistFlat: (m.waist + 2) / 2, hipFlat: (m.hip + 13) / 2, thighFlat: (m.hip + 13) * 0.295, rise: 29, inseam: m.inseam - 3, hemFlat: 22 },
})
export const neutralTop = (m: Measurements): GarmentLook => ({
  category: 'TSHIRT',
  color: '#efeeea',
  spec: { shoulder: m.shoulder + 2.5, chestFlat: (m.chest + 14) / 2, length: m.height * 0.4, sleeve: 21.5 },
})
