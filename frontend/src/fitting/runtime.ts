import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { BODY_PARAMS, LANDMARK_KEYS, solveBody, type BodyAsset, type SolvedBody } from './bodyModel.ts'
import type { GarmentGeometry } from './garment.ts'
import type { GarmentSpec, Measurements } from './types.ts'
import type { GarmentRequest, WorkerIn, WorkerOut } from './worker.ts'

export const BODY_MODEL_URL = '/models/mannequin.glb'

/** interleaved 여부와 상관없이 촘촘한 배열로 꺼낸다. */
function flat(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): Float32Array {
  const out = new Float32Array(a.count * a.itemSize)
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k)
  return out
}

/** GLB를 읽어 앱이 요구하는 morph 이름과 기준점이 있는지 확인한다. */
export async function loadBodyAsset(url = BODY_MODEL_URL): Promise<BodyAsset> {
  const gltf = await new GLTFLoader().loadAsync(url)
  let mesh: THREE.Mesh | undefined
  gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) mesh ??= o as THREE.Mesh })
  if (!mesh) throw new Error('모델에 메시가 없습니다.')
  const g = mesh.geometry
  const names = Object.entries(mesh.morphTargetDictionary ?? {})
  const targets: BodyAsset['targets'] = {}
  for (const [name, i] of names) targets[name] = flat(g.morphAttributes.position![i])
  for (const p of BODY_PARAMS) for (const s of ['inc', 'dec']) if (!targets[`${p}_${s}`]) throw new Error(`모델에 morph target ${p}_${s} 이(가) 없습니다.`)
  const landmarks = (mesh.userData.landmarks ?? {}) as BodyAsset['landmarks']
  for (const k of LANDMARK_KEYS) if (landmarks[k] === undefined) throw new Error(`모델에 기준점 ${k} 이(가) 없습니다.`)
  const region = g.getAttribute('_region')
  if (!region) throw new Error('모델에 _REGION 속성이 없습니다.')
  return {
    base: flat(g.getAttribute('position')),
    index: g.getIndex()!.array as Uint16Array,
    region: Uint8Array.from(flat(region)),
    targets, landmarks,
  }
}

let assetPromise: Promise<BodyAsset> | null = null
export function bodyAsset(): Promise<BodyAsset> {
  assetPromise ??= loadBodyAsset().catch((e) => { assetPromise = null; throw e })
  return assetPromise
}

export function useBodyAsset() {
  const [state, set] = useState<{ asset?: BodyAsset; error?: string }>({})
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    bodyAsset().then((asset) => live && set({ asset }), (e) => live && set({ error: e instanceof Error ? e.message : String(e) }))
    return () => { live = false }
  }, [attempt])
  return { ...state, retry: () => { set({}); setAttempt((n) => n + 1) } }
}

/** 직전 해를 시작점으로 삼아 슬라이더를 움직이는 동안에도 매 프레임 풀 수 있게 한다. */
export function useSolvedBody(asset: BodyAsset | undefined, m: Measurements): SolvedBody | null {
  const last = useRef<number[] | undefined>(undefined)
  const key = JSON.stringify(m)
  return useMemo(() => {
    if (!asset) return null
    let r = solveBody(asset, m, last.current)
    if (r.maxErrorCm > 0.2) r = solveBody(asset, m)
    last.current = r.params
    return r
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asset, key])
}

// ------------------------------------------------------------------ 드레이프 워커
let worker: Worker | null = null
let seq = 0
const waiting = new Map<number, { ok: (g: GarmentGeometry) => void; fail: (e: Error) => void }>()

async function getWorker() {
  const asset = await bodyAsset()
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (e: MessageEvent<WorkerOut>) => {
      const w = waiting.get(e.data.id)
      waiting.delete(e.data.id)
      if (e.data.garment) w?.ok(e.data.garment)
      else w?.fail(new Error(e.data.error))
    }
    worker.onerror = (e) => { for (const w of waiting.values()) w.fail(new Error(e.message)); waiting.clear() }
    worker.postMessage({ type: 'asset', asset } satisfies WorkerIn)
  }
  return worker
}
const memo = new Map<string, Promise<GarmentGeometry>>()
export function requestGarment(measurements: Measurements, garment: GarmentRequest, overBottom?: GarmentSpec) {
  const key = JSON.stringify([measurements, garment, overBottom?.rise ?? null])
  let p = memo.get(key)
  if (!p) {
    p = getWorker().then((w) => new Promise<GarmentGeometry>((ok, fail) => {
      const id = ++seq
      waiting.set(id, { ok, fail })
      w.postMessage({ type: 'drape', id, measurements, garment, overBottom } satisfies WorkerIn)
    }))
    p.catch(() => memo.delete(key))
    memo.set(key, p)
    if (memo.size > 24) memo.delete(memo.keys().next().value!)
  }
  return p
}
