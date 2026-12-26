import { NodeIO } from '@gltf-transform/core'
import { fileURLToPath } from 'node:url'
import type { BodyAsset } from '../src/fitting/bodyModel.ts'

export async function loadAsset(): Promise<BodyAsset> {
  const doc = await new NodeIO().read(fileURLToPath(new URL('../public/models/mannequin.glb', import.meta.url)))
  const mesh = doc.getRoot().listMeshes()[0]
  const prim = mesh.listPrimitives()[0]
  const extras = mesh.getExtras() as { targetNames: string[]; landmarks: BodyAsset['landmarks'] }
  const targets: BodyAsset['targets'] = {}
  prim.listTargets().forEach((t, i) => { targets[extras.targetNames[i]] = t.getAttribute('POSITION')!.getArray() as Float32Array })
  return {
    base: prim.getAttribute('POSITION')!.getArray() as Float32Array,
    index: prim.getIndices()!.getArray() as Uint16Array,
    region: Uint8Array.from(prim.getAttribute('_REGION')!.getArray()!),
    targets,
    landmarks: extras.landmarks,
  }
}
