import { solveBody, type BodyAsset } from './bodyModel.ts'
import { bodySdf } from './drape.ts'
import { buildGarment, type GarmentGeometry } from './garment.ts'
import type { Category, GarmentSpec, Measurements } from './types.ts'
import type { Sdf } from './sdf.ts'

export interface GarmentRequest { category: Category; spec: GarmentSpec }
export type WorkerIn =
  | { type: 'asset'; asset: BodyAsset }
  | { type: 'drape'; id: number; measurements: Measurements; garment: GarmentRequest; overBottom?: GarmentSpec }
export type WorkerOut = { id: number; garment?: GarmentGeometry; error?: string }

let asset: BodyAsset | null = null
let cache: { key: string; body: Float32Array; sdf: Sdf } | null = null

self.onmessage = (e: MessageEvent<WorkerIn>) => {
  const m = e.data
  if (m.type === 'asset') { asset = m.asset; cache = null; return }
  try {
    if (!asset) throw new Error('body asset not ready')
    const key = JSON.stringify(m.measurements)
    if (cache?.key !== key) {
      const body = solveBody(asset, m.measurements).positions
      cache = { key, body, sdf: bodySdf(asset, body) }
    }
    const waistY = m.overBottom ? cache.body[asset.landmarks.crotch * 3 + 1] + (m.overBottom.rise ?? 29) / 100 : undefined
    const garment = buildGarment(asset, cache.body, cache.sdf, m.garment.category, m.garment.spec, waistY)
    const transfer = Object.values(garment).map((a) => (a as Float32Array).buffer as ArrayBuffer)
    ;(self as unknown as Worker).postMessage({ id: m.id, garment } satisfies WorkerOut, transfer)
  } catch (err) {
    ;(self as unknown as Worker).postMessage({ id: m.id, error: String(err) } satisfies WorkerOut)
  }
}
