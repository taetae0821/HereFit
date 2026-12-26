import { Environment, Lightformer } from '@react-three/drei'

/** 외부 HDR 없이 구성한 스튜디오 조명 */
export function StudioLights({ intensity = 1, shadowSize = 2048 }: { intensity?: number; shadowSize?: number }) {
  return (
    <>
      <Environment resolution={256} frames={1} environmentIntensity={0.78 * intensity}>
        <color attach="background" args={['#b4b3b1']} />
        <Lightformer form="rect" intensity={2.6} position={[-3, 3.5, 3]} scale={[3, 4, 1]} target={[0, 1, 0]} />
        <Lightformer form="rect" intensity={1.2} position={[4, 2, 2]} scale={[2, 4, 1]} target={[0, 1, 0]} />
        <Lightformer form="rect" intensity={2} position={[0, 3, -4]} scale={[5, 2, 1]} target={[0, 1, 0]} />
        <Lightformer form="rect" intensity={1.4} position={[0, 6, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[5, 5, 1]} />
      </Environment>
      <directionalLight
        position={[-1.9, 3.6, 2.4]} intensity={1.75 * intensity} castShadow
        shadow-mapSize={[shadowSize, shadowSize]} shadow-bias={-0.0004} shadow-normalBias={0.006} shadow-radius={5}
        shadow-camera-left={-1.6} shadow-camera-right={1.6} shadow-camera-top={2} shadow-camera-bottom={-1.6}
        shadow-camera-near={0.5} shadow-camera-far={9}
      />
      <directionalLight position={[2.6, 2.2, -2.4]} intensity={0.75 * intensity} />
    </>
  )
}
