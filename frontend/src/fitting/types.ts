/** 신체 치수. 단위는 모두 cm. */
export interface Measurements {
  height: number
  shoulder: number
  chest: number
  waist: number
  hip: number
  arm: number
  inseam: number
}
export type MeasurementKey = keyof Measurements

export const MEASUREMENT_KEYS: MeasurementKey[] = ['height', 'shoulder', 'chest', 'waist', 'hip', 'arm', 'inseam']

/** 상품 실측 치수. 단위 cm. *Flat 은 펼쳐 놓고 잰 단면(둘레의 절반)이다. */
export interface GarmentSpec {
  shoulder?: number | null
  chestFlat?: number | null
  waistFlat?: number | null
  length?: number | null
  sleeve?: number | null
  hipFlat?: number | null
  thighFlat?: number | null
  rise?: number | null
  inseam?: number | null
  hemFlat?: number | null
}

export type Category = 'TSHIRT' | 'LONG_SLEEVE' | 'HOODIE' | 'SHIRT' | 'PANTS' | 'OUTER'
