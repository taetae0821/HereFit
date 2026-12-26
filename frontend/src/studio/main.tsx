/** 상품 이미지·배너를 렌더링하는 개발용 페이지. 배포 빌드에는 포함되지 않는다. (tools/render-assets.mjs) */
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ContactShadows } from '@react-three/drei'
import { Canvas, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { StudioLights } from '@/fitting/Lights.tsx'
import { BodyMesh, GarmentMesh, useGarment, type GarmentLook, type ZoneColors } from '@/fitting/meshes.tsx'
import { useBodyAsset, useSolvedBody } from '@/fitting/runtime.ts'
import type { Measurements } from '@/fitting/types.ts'

export interface Shot {
  figures: { m: Measurements; top?: GarmentLook; bottom?: GarmentLook; x?: number; z?: number; yaw?: number; hideBody?: boolean; bodyColor?: string; zones?: ZoneColors }[]
  camera: { pos: [number, number, number]; look: [number, number, number]; fov: number }
  bg: string
  floor?: string
  light?: number
  /** 창문 그림자 */
  gobo?: boolean
}
declare global { interface Window { setShot: (s: Shot) => void; shotReady: boolean } }

let pending = 0
function Figure(f: Shot['figures'][number]) {
  const { asset } = useBodyAsset()
  const solved = useSolvedBody(asset, f.m)
  const b = useGarment(f.m, f.bottom ?? null)
  const t = useGarment(f.m, f.top ?? null, f.bottom?.spec)
  const ok = !!solved && (!f.top || t.look === f.top) && (!f.bottom || b.look === f.bottom)
  useEffect(() => { if (!ok) { pending++; return () => { pending-- } } }, [ok])
  if (!asset || !solved) return null
  return (
    <group position={[f.x ?? 0, 0, f.z ?? 0]} rotation-y={((f.yaw ?? 0) * Math.PI) / 180}>
      {!f.hideBody && <BodyMesh asset={asset} solved={solved} color={f.bodyColor} />}
      {b.geometry && b.look && <GarmentMesh data={b.geometry} look={b.look} color={b.look.color} />}
      {t.geometry && t.look && <GarmentMesh data={t.geometry} look={t.look} color={t.look.color} zoneColors={f.zones} />}
    </group>
  )
}
function Cam({ c }: { c: Shot['camera'] }) {
  const { camera, size } = useThree()
  useEffect(() => {
    const p = camera as THREE.PerspectiveCamera
    p.position.set(...c.pos); p.fov = c.fov; p.aspect = size.width / size.height
    p.lookAt(...c.look); p.updateProjectionMatrix()
  }, [camera, c, size])
  return null
}
function Gobo() {
  // 창살 모양의 가림판이 배경과 인물에 그림자를 드리운다
  const bars: [number, number, number, number][] = [[-1.5, 0, 1.1, 5], [1.45, 0, 1.0, 5], [0, 0, 0.09, 5], [0, 0.72, 4, 0.07], [0, -0.3, 4, 0.07], [0, 2.2, 5, 1.6], [0, -2.2, 5, 1.9]]
  return <group position={[-2.6, 3.1, 2.7]} ref={(g) => { g?.lookAt(0.2, 1.2, 0) }}>{bars.map(([x, y, w, h], i) => <mesh key={i} position={[x, y, 0]} castShadow><planeGeometry args={[w, h]} /><meshBasicMaterial side={THREE.DoubleSide} colorWrite={false} depthWrite={false} /></mesh>)}</group>
}
function App() {
  const [shot, set] = useState<Shot | null>(null)
  useEffect(() => {
    window.setShot = (s) => { window.shotReady = false; set(s); const t0 = Date.now(); const id = setInterval(() => { if (Date.now() - t0 > 700 && pending === 0) { clearInterval(id); setTimeout(() => { window.shotReady = true }, 350) } }, 50) }
  }, [])
  if (!shot) return null
  return (
    <Canvas shadows="percentage" gl={{ antialias: true, preserveDrawingBuffer: true, toneMapping: THREE.NeutralToneMapping }} dpr={2}>
      <color attach="background" args={[shot.bg]} />
      <Cam c={shot.camera} />
      {shot.gobo ? (
        <>
          <hemisphereLight args={['#ffffff', '#b9b4ab', 1.5]} />
          <directionalLight position={[-3.9, 4.05, 4.05]} intensity={3.4} color="#fff3e2" castShadow shadow-mapSize={[4096, 4096]} shadow-bias={-0.0004} shadow-normalBias={0.008} shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} shadow-camera-far={14} />
          <Gobo />
          <mesh position={[0, 0, -1.4]} receiveShadow><planeGeometry args={[16, 10]} /><meshStandardMaterial color={shot.bg} roughness={1} /></mesh>
        </>
      ) : <StudioLights intensity={shot.light ?? 1} shadowSize={4096} />}
      {shot.figures.map((f, i) => <Figure key={JSON.stringify(f) + i} {...f} />)}
      {shot.floor && <>
        <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[30, 30]} /><meshStandardMaterial color={shot.floor} roughness={1} /></mesh>
        <ContactShadows opacity={0.4} blur={2.2} scale={4} far={1} />
      </>}
    </Canvas>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
