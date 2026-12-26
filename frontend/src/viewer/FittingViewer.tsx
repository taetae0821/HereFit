import { Component, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows } from '@react-three/drei'
import * as THREE from 'three'
import type { BodyAsset } from '@/fitting/bodyModel.ts'
import { StudioLights } from '@/fitting/Lights.tsx'
import { BodyMesh, GarmentMesh, useGarment, type GarmentLook, type ZoneColors } from '@/fitting/meshes.tsx'
import { useBodyAsset, useSolvedBody } from '@/fitting/runtime.ts'
import type { Measurements } from '@/fitting/types.ts'
import { Icon } from '@/components/Icon.tsx'

export interface Figure {
  id: string
  label?: string
  measurements: Measurements
  top?: GarmentLook | null
  bottom?: GarmentLook | null
  /** 부위별 여유 색을 칠할 옷 */
  zones?: { on: 'top' | 'bottom'; colors: ZoneColors } | null
}
interface Props {
  figures: Figure[]
  focus?: 'top' | 'bottom' | 'full'
  /** 3D를 쓸 수 없을 때 보여줄 사진 */
  fallbackImage?: string
  className?: string
  children?: ReactNode
}

const VIEWS = [{ label: '정면', yaw: 0 }, { label: '측면', yaw: 90 }, { label: '후면', yaw: 180 }]
const SPACING = 0.86
const MAX_ZOOM = 3.4

interface Rig { yaw: number; zoom: number; pan: number; curYaw: number; curZoom: number; curPan: number }

export function FittingViewer(props: Props) {
  const { asset, error, retry } = useBodyAsset()
  const [crashed, setCrashed] = useState<string | null>(null)
  const [epoch, setEpoch] = useState(0)
  const webgl = useMemo(hasWebGL, [])
  const reset = () => { setCrashed(null); setEpoch((n) => n + 1); retry() }

  if (!webgl) return <Fallback {...props} title="이 브라우저에서는 3D를 표시할 수 없습니다" detail="WebGL을 켜거나 최신 브라우저에서 열어 주세요. 사이즈 추천은 그대로 사용할 수 있습니다." />
  if (error || crashed) return <Fallback {...props} title="3D 모델을 불러오지 못했습니다" detail="잠시 후 다시 시도해 주세요. 사이즈 추천은 그대로 사용할 수 있습니다." onRetry={reset} />
  return (
    <Boundary key={epoch} onError={setCrashed}>
      <Stage {...props} asset={asset} onLost={() => setCrashed('context lost')} />
    </Boundary>
  )
}

function Stage({ figures, focus = 'full', className = '', children, asset, onLost }: Props & { asset?: BodyAsset; onLost: () => void }) {
  const rig = useRef<Rig>({ yaw: 0, zoom: 1, pan: 0, curYaw: 0, curZoom: 1, curPan: 0 })
  const wake = useRef<() => void>(() => {})
  const box = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const [view, setView] = useState<number | null>(0)
  const [zoomed, setZoomed] = useState(1)
  const [busy, setBusy] = useState<Record<string, boolean>>({})
  const [failed, setFailed] = useState<Record<string, boolean>>({})

  const syncView = () => {
    const y = ((rig.current.yaw % 360) + 360) % 360
    setView(VIEWS.find((v) => Math.abs(v.yaw - y) < 1)?.yaw ?? null)
  }
  const rotate = useCallback((deg: number) => { rig.current.yaw += deg; syncView(); wake.current() }, [])
  const face = (yaw: number) => {
    // 가까운 방향으로 돌린다
    const d = ((yaw - rig.current.yaw) % 360 + 540) % 360 - 180
    rig.current.yaw += d
    setView(yaw)
    wake.current()
  }
  const zoom = useCallback((factor: number) => {
    const r = rig.current
    r.zoom = Math.max(1, Math.min(MAX_ZOOM, r.zoom * factor))
    if (r.zoom === 1) r.pan = 0
    setZoomed(r.zoom)
    wake.current()
  }, [])

  useEffect(() => {
    const el = box.current
    if (!el) return
    const wheel = (e: WheelEvent) => {
      // 더 확대·축소할 수 없으면 페이지 스크롤을 막지 않는다
      const out = e.deltaY > 0
      if ((out && rig.current.zoom <= 1) || (!out && rig.current.zoom >= MAX_ZOOM)) return
      e.preventDefault()
      zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  }, [zoom])

  const down = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    const ps = pointers.current, p = ps.get(e.pointerId)
    if (!p) return
    const next = { x: e.clientX, y: e.clientY }
    if (ps.size === 1) {
      const r = rig.current
      r.yaw += (next.x - p.x) * 0.45
      if (r.zoom > 1.05) r.pan = Math.max(-0.7, Math.min(0.7, r.pan + ((next.y - p.y) * 0.0022) / r.zoom))
      r.curYaw = r.yaw
      wake.current()
    } else if (ps.size === 2) {
      const other = [...ps].find(([id]) => id !== e.pointerId)![1]
      const before = Math.hypot(p.x - other.x, p.y - other.y), after = Math.hypot(next.x - other.x, next.y - other.y)
      if (before > 0) zoom(after / before)
    }
    ps.set(e.pointerId, next)
  }
  const up = (e: PointerEvent) => { if (pointers.current.delete(e.pointerId)) syncView() }
  const key = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    const act: Record<string, () => void> = { ArrowLeft: () => rotate(-15), ArrowRight: () => rotate(15), '+': () => zoom(1.25), '=': () => zoom(1.25), '-': () => zoom(0.8) }
    if (act[e.key]) { e.preventDefault(); act[e.key]() }
  }

  const waiting = Object.values(busy).some(Boolean)
  const broken = Object.values(failed).some(Boolean)
  return (
    <div
      ref={box}
      className={`relative overflow-hidden bg-stage select-none ${className}`}
      role="group" tabIndex={0}
      aria-label="3D 피팅 화면. 좌우 화살표로 회전, 더하기와 빼기로 확대·축소"
      onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}
      style={{ cursor: 'grab', touchAction: zoomed > 1.05 ? 'none' : 'pan-y' }}
    >
      {asset && (
        <Canvas
          shadows="percentage" frameloop="demand" dpr={[1, 2]}
          gl={{ antialias: true, toneMapping: THREE.NeutralToneMapping }}
          onCreated={({ gl }) => gl.domElement.addEventListener('webglcontextlost', onLost, { once: true })}
          style={{ position: 'absolute', inset: 0 }}
        >
          <color attach="background" args={['#ececeb']} />
          <Camera rig={rig} wake={wake} count={figures.length} height={Math.max(...figures.map((f) => f.measurements.height)) / 100} focus={focus} />
          <StudioLights />
          {figures.map((f, i) => (
            <Model
              key={f.id} figure={f} asset={asset} rig={rig} x={(i - (figures.length - 1) / 2) * SPACING}
              onBusy={(v) => setBusy((s) => (s[f.id] === v ? s : { ...s, [f.id]: v }))}
              onFail={(v) => setFailed((s) => (!!s[f.id] === v ? s : { ...s, [f.id]: v }))}
            />
          ))}
          <ContactShadows opacity={0.42} blur={2.4} scale={5} far={0.8} resolution={512} />
        </Canvas>
      )}
      {!asset && <div className="absolute inset-0 grid place-items-center"><p className="animate-pulse text-sm text-sub">마네킹을 준비하고 있습니다</p></div>}

      {figures.length > 1 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[68px] flex justify-center">
          {figures.map((f) => <span key={f.id} className="flex w-[38%] max-w-64 justify-center"><span className="truncate bg-white px-2.5 py-1 text-sm font-semibold">{f.label}</span></span>)}
        </div>
      )}
      <div className="absolute top-4 left-4 flex gap-px bg-line" role="group" aria-label="보는 방향">
        {VIEWS.map((v) => (
          <button key={v.yaw} type="button" onClick={() => face(v.yaw)} aria-pressed={view === v.yaw}
            className={`h-10 px-4 text-sm transition-colors ${view === v.yaw ? 'bg-ink text-paper' : 'bg-white hover:bg-paper'}`}>{v.label}</button>
        ))}
      </div>
      <div className="absolute right-4 bottom-4 flex gap-px bg-line" role="group" aria-label="회전과 확대">
        <Tool label="왼쪽으로 회전" icon="rotateLeft" onClick={() => rotate(-45)} />
        <Tool label="오른쪽으로 회전" icon="rotateRight" onClick={() => rotate(45)} />
        <Tool label="축소" icon="minus" onClick={() => zoom(1 / 1.35)} disabled={zoomed <= 1.001} />
        <Tool label="확대" icon="plus" onClick={() => zoom(1.35)} disabled={zoomed >= MAX_ZOOM - 0.001} />
      </div>
      <p role="status" className="pointer-events-none absolute bottom-6 left-4 text-xs text-sub">
        {broken ? '옷 모양을 계산하지 못했습니다. 다른 사이즈를 선택해 보세요.' : waiting ? '옷 모양을 계산하고 있습니다' : ''}
      </p>
      {children}
    </div>
  )
}

function Tool({ label, icon, onClick, disabled }: { label: string; icon: 'rotateLeft' | 'rotateRight' | 'minus' | 'plus'; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}
      className="grid size-11 place-items-center bg-white transition-colors hover:bg-paper disabled:text-line">
      <Icon name={icon} />
    </button>
  )
}

function Model({ figure: f, asset, rig, x, onBusy, onFail }: { figure: Figure; asset: BodyAsset; rig: { current: Rig }; x: number; onBusy: (v: boolean) => void; onFail: (v: boolean) => void }) {
  const group = useRef<THREE.Group>(null)
  const { invalidate } = useThree()
  const solved = useSolvedBody(asset, f.measurements)
  const bottom = useGarment(f.measurements, f.bottom ?? null)
  const top = useGarment(f.measurements, f.top ?? null, f.bottom?.spec)
  const busy = bottom.busy || top.busy
  const fail = !!(bottom.error || top.error)
  useEffect(() => { onBusy(busy) }, [busy]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onFail(fail) }, [fail]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onBusy(false), []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { invalidate() })
  useFrame(() => { if (group.current) group.current.rotation.y = (rig.current.curYaw * Math.PI) / 180 })
  if (!solved) return null
  return (
    <group ref={group} position-x={x}>
      <BodyMesh asset={asset} solved={solved} />
      {f.bottom && bottom.geometry && bottom.look && <GarmentMesh data={bottom.geometry} look={bottom.look} color={f.bottom.color} zoneColors={f.zones?.on === 'bottom' ? f.zones.colors : null} />}
      {f.top && top.geometry && top.look && <GarmentMesh data={top.geometry} look={top.look} color={f.top.color} zoneColors={f.zones?.on === 'top' ? f.zones.colors : null} />}
    </group>
  )
}

function Camera({ rig, wake, count, height, focus }: { rig: { current: Rig }; wake: { current: () => void }; count: number; height: number; focus: 'top' | 'bottom' | 'full' }) {
  const { camera, size, invalidate } = useThree()
  const smooth = useMemo(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  useEffect(() => { wake.current = invalidate; invalidate() }, [wake, invalidate, count, height, focus, size])
  useFrame((_, dt) => {
    const r = rig.current, k = smooth ? 1 - Math.exp(-Math.min(dt, 0.05) * 9) : 1
    r.curYaw += (r.yaw - r.curYaw) * k
    r.curZoom += (r.zoom - r.curZoom) * k
    r.curPan += (r.pan - r.curPan) * k
    const cam = camera as THREE.PerspectiveCamera
    const fov = 20, aspect = size.width / Math.max(1, size.height)
    const half = Math.tan((fov * Math.PI) / 360)
    // 버튼과 이름표가 머리와 발을 가리지 않을 만큼 여백을 둔다
    const needH = height * (size.width < 640 || count > 1 ? 1.34 : 1.2), needW = 0.95 + (count - 1) * SPACING
    const dist = Math.max(needH / 2 / half, needW / 2 / half / aspect) / r.curZoom + 0.15
    const target = focus === 'top' ? height * 0.68 : focus === 'bottom' ? height * 0.3 : height * 0.6
    const t = Math.min(1, (r.curZoom - 1) / 0.9)
    const y = height * 0.485 + (target - height * 0.485) * t + r.curPan
    cam.fov = fov; cam.aspect = aspect
    cam.position.set(0, y + 0.12, dist)
    cam.lookAt(0, y, 0)
    cam.updateProjectionMatrix()
    if (Math.abs(r.yaw - r.curYaw) > 0.05 || Math.abs(r.zoom - r.curZoom) > 0.002 || Math.abs(r.pan - r.curPan) > 0.001) invalidate()
  })
  return null
}

function Fallback({ className = '', fallbackImage, title, detail, onRetry, children }: Props & { title: string; detail: string; onRetry?: () => void }) {
  return (
    <div className={`relative overflow-hidden bg-stage ${className}`}>
      {fallbackImage && <img src={fallbackImage} alt="마네킹이 상품을 착용한 사진" className="absolute inset-0 size-full object-contain opacity-60" />}
      <div role="alert" className="absolute inset-x-4 bottom-4 border border-line bg-white p-5">
        <p className="font-semibold">{title}</p>
        <p className="mt-1 text-sm text-sub">{detail}</p>
        {onRetry && <button type="button" onClick={onRetry} className="mt-3 h-10 bg-ink px-4 text-sm text-paper">다시 시도</button>}
      </div>
      {children}
    </div>
  )
}

class Boundary extends Component<{ children: ReactNode; onError: (m: string) => void }, { broken: boolean }> {
  state = { broken: false }
  static getDerivedStateFromError() { return { broken: true } }
  componentDidCatch(e: Error) { this.props.onError(e.message) }
  render() { return this.state.broken ? null : this.props.children }
}

function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}
