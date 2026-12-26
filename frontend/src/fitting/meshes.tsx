import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { computeNormals, type BodyAsset, type SolvedBody } from './bodyModel.ts'
import type { GarmentGeometry } from './garment.ts'
import { garmentTextures } from './garmentTexture.ts'
import { ZONES, type Zone } from './pattern.ts'
import { requestGarment } from './runtime.ts'
import type { Category, GarmentSpec, Measurements } from './types.ts'

export function BodyMesh({ asset, solved, color = '#dcd8d2' }: { asset: BodyAsset; solved: SolvedBody; color?: string }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(asset.base.length), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(asset.base.length), 3))
    g.setIndex(new THREE.BufferAttribute(asset.index, 1))
    return g
  }, [asset])
  useMemo(() => {
    const p = geo.getAttribute('position') as THREE.BufferAttribute, n = geo.getAttribute('normal') as THREE.BufferAttribute
    ;(p.array as Float32Array).set(solved.positions)
    computeNormals(solved.positions, asset.index, n.array as Float32Array)
    p.needsUpdate = n.needsUpdate = true
    geo.computeBoundingSphere()
  }, [geo, solved, asset])
  useEffect(() => () => geo.dispose(), [geo])
  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshPhysicalMaterial color={color} roughness={0.62} clearcoat={0.12} clearcoatRoughness={0.6} />
    </mesh>
  )
}

export interface GarmentLook {
  category: Category
  spec: GarmentSpec
  color: string
}
export type ZoneColors = Partial<Record<Zone, string>>

/** 요청한 치수·의류에 맞는 메시를 워커에서 받아온다. 새 결과가 올 때까지 이전 모습을 유지한다. */
export function useGarment(m: Measurements, look: GarmentLook | null, overBottom?: GarmentSpec) {
  const [state, set] = useState<{ geometry: GarmentGeometry | null; look: GarmentLook | null; busy: boolean; error: string | null }>({ geometry: null, look: null, busy: false, error: null })
  const key = JSON.stringify([m, look?.category, look?.spec, overBottom?.rise ?? null])
  useEffect(() => {
    if (!look) { set({ geometry: null, look: null, busy: false, error: null }); return }
    let live = true
    set((s) => ({ ...s, busy: true, error: null }))
    // 슬라이더를 끄는 동안 계산이 쌓이지 않게 잠깐 기다린다
    const t = setTimeout(() => {
      requestGarment(m, { category: look.category, spec: look.spec }, overBottom).then(
        (geometry) => live && set({ geometry, look, busy: false, error: null }),
        (e) => live && set((s) => ({ ...s, busy: false, error: String(e) })),
      )
    }, 60)
    return () => { live = false; clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}

const FABRIC: Record<Category, { roughness: number; sheen: number; bump: number }> = {
  TSHIRT: { roughness: 0.88, sheen: 0.25, bump: 0.7 },
  LONG_SLEEVE: { roughness: 0.88, sheen: 0.25, bump: 0.7 },
  HOODIE: { roughness: 0.95, sheen: 0.45, bump: 1.1 },
  SHIRT: { roughness: 0.76, sheen: 0.1, bump: 0.7 },
  PANTS: { roughness: 0.92, sheen: 0.08, bump: 0.9 },
  OUTER: { roughness: 0.8, sheen: 0.1, bump: 0.9 },
}

export function GarmentMesh({ data, look, color, zoneColors }: { data: GarmentGeometry; look: GarmentLook; color: string; zoneColors?: ZoneColors | null }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(data.positions, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3))
    g.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2))
    g.setAttribute('zoneTint', new THREE.BufferAttribute(new Float32Array((data.positions.length / 3) * 4), 4))
    g.setIndex(new THREE.BufferAttribute(data.index, 1))
    return g
  }, [data])
  useEffect(() => () => geo.dispose(), [geo])

  const zoneKey = JSON.stringify(zoneColors ?? null)
  useMemo(() => {
    const a = geo.getAttribute('zoneTint') as THREE.BufferAttribute, t = a.array as Float32Array
    t.fill(0)
    if (zoneColors) {
      const cols = ZONES.map((z) => (zoneColors[z] ? new THREE.Color(zoneColors[z]) : null))
      for (let i = 0; i < t.length / 4; i++) {
        let w = 0, r = 0, g = 0, b = 0
        cols.forEach((c, k) => {
          const s = c ? data.zones[i * ZONES.length + k] : 0
          if (!c || s <= 0.02) return
          w += s; r += c.r * s; g += c.g * s; b += c.b * s
        })
        if (w > 0) { t[i * 4] = r / w; t[i * 4 + 1] = g / w; t[i * 4 + 2] = b / w; t[i * 4 + 3] = Math.min(1, w) * 0.82 }
      }
    }
    a.needsUpdate = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geo, zoneKey])

  const specKey = JSON.stringify([look.category, look.spec])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const tex = useMemo(() => garmentTextures(look.category, look.spec), [specKey])
  useEffect(() => () => { tex.map.dispose(); tex.bumpMap.dispose() }, [tex])
  const f = FABRIC[look.category]
  const mat = useRef<THREE.MeshPhysicalMaterial>(null)
  return (
    <mesh geometry={geo} castShadow receiveShadow>
      <meshPhysicalMaterial
        ref={mat}
        color={color}
        map={tex.map}
        bumpMap={tex.bumpMap}
        bumpScale={f.bump}
        roughness={f.roughness}
        sheen={f.sheen}
        sheenRoughness={0.6}
        sheenColor={color}
        side={THREE.DoubleSide}
        shadowSide={THREE.DoubleSide}
        onBeforeCompile={(s) => {
          s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nattribute vec4 zoneTint;\nvarying vec4 vZone;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = zoneTint;')
          s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec4 vZone;')
            .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vZone.rgb, vZone.a);')
        }}
      />
    </mesh>
  )
}
