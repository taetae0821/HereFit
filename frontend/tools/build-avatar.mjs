/**
 * MakeHuman(CC0) 베이스 메시 → public/models/mannequin.glb
 *
 *   git clone --depth 1 https://github.com/makehumancommunity/makehuman.git /some/dir
 *   MAKEHUMAN_DIR=/some/dir npm run build:avatar
 *
 * 하는 일
 *  1. 성별 중립에 가깝게 혼합한 기본 체형을 만든다.
 *  2. 팔을 자연스럽게 내린 자세를 스키닝으로 구워 넣는다(모든 morph target에도 동일 적용).
 *  3. 치수 조절용 morph target(증가/감소 쌍)과 측정 기준점(landmark)을 GLB에 저장한다.
 *
 * 데이터(에셋)만 사용하며 MakeHuman의 소스 코드(AGPL)는 사용하지 않는다.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Document, NodeIO } from '@gltf-transform/core'

const MH = process.env.MAKEHUMAN_DIR
if (!MH) {
  console.error('MAKEHUMAN_DIR 환경변수에 makehuman 저장소 경로를 지정하세요.')
  process.exit(1)
}
const DATA = path.join(MH, 'makehuman/data')
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/models/mannequin.glb')
const DM_TO_M = 0.1

// ---------------------------------------------------------------- 원본 읽기
const verts = []
const faces = []
let group = ''
for (const line of fs.readFileSync(path.join(DATA, '3dobjs/base.obj'), 'utf8').split('\n')) {
  if (line.startsWith('v ')) verts.push(line.split(/\s+/).slice(1, 4).map(Number))
  else if (line.startsWith('g ')) group = line.slice(2).trim()
  else if (line.startsWith('f ') && ['body', 'helper-l-eye', 'helper-r-eye'].includes(group)) {
    faces.push({ group, idx: line.trim().split(/\s+/).slice(1).map((t) => parseInt(t, 10) - 1) })
  }
}
const N = verts.length
const base0 = new Float64Array(N * 3)
verts.forEach((v, i) => base0.set(v, i * 3))

function target(rel) {
  const d = new Float64Array(N * 3)
  for (const line of fs.readFileSync(path.join(DATA, 'targets', `${rel}.target`), 'utf8').split('\n')) {
    if (!line || line[0] === '#') continue
    const [i, x, y, z] = line.trim().split(/\s+/).map(Number)
    d[i * 3] = x
    d[i * 3 + 1] = y
    d[i * 3 + 2] = z
  }
  return d
}
/** 여러 타깃의 가중합 */
function mix(parts) {
  const out = new Float64Array(N * 3)
  for (const [rel, w] of parts) {
    const t = target(rel)
    for (let i = 0; i < out.length; i++) out[i] += t[i] * w
  }
  return out
}
const add = (a, b, w = 1) => a.map((v, i) => v + b[i] * w)

// ---------------------------------------------------------------- 기본 체형
const M = 0.62 // 중립 마네킹: 두 기본 체형의 혼합 비율
const macro = (muscle, weight) => [
  [`macrodetails/universal-male-young-${muscle}muscle-${weight}weight`, M],
  [`macrodetails/universal-female-young-${muscle}muscle-${weight}weight`, 1 - M],
]
const avgMacro = mix(macro('average', 'average'))
const races = ['african', 'asian', 'caucasian']
const raceMix = mix(races.flatMap((r) => [
  [`macrodetails/${r}-male-young`, M / 3],
  [`macrodetails/${r}-female-young`, (1 - M) / 3],
]))
const proportions = mix([
  ['macrodetails/proportions/male-young-averagemuscle-averageweight-idealproportions', M * 0.5],
  ['macrodetails/proportions/female-young-averagemuscle-averageweight-idealproportions', (1 - M) * 0.5],
])
const base = add(add(add(base0, avgMacro), raceMix), proportions)

const pair = (names, sign) => names.map(([n, w]) => [`measure/measure-${n}-${sign}`, w])
const measurePair = (names) => ({ inc: mix(pair(names, 'incr')), dec: mix(pair(names, 'decr')) })

/** 이름_inc / 이름_dec 로 저장된다. 앱의 bodyModel.ts 와 이름을 맞춘다. */
const params = {
  mass: { inc: add(mix(macro('average', 'max')), avgMacro, -1), dec: add(mix(macro('average', 'min')), avgMacro, -1) },
  chest: measurePair([['bust-circ', 1], ['underbust-circ', 0.8]]),
  waist: measurePair([['waist-circ', 1]]),
  hip: measurePair([['hips-circ', 1], ['thigh-circ', 0.45]]),
  shoulder: measurePair([['shoulder-dist', 1]]),
  arm: measurePair([['upperarm-length', 1], ['lowerarm-length', 1]]),
  leg: measurePair([['upperleg-height', 1], ['lowerleg-height', 1]]),
  torso: measurePair([['napetowaist-dist', 1], ['waisttohip-dist', 0.6]]),
}

// ---------------------------------------------------------------- 자세(팔 내리기)
const rig = JSON.parse(fs.readFileSync(path.join(DATA, 'rigs/default.mhskel'), 'utf8'))
const weights = JSON.parse(fs.readFileSync(path.join(DATA, 'rigs/default_weights.mhw'), 'utf8')).weights
const jointPos = (p, name) => {
  const ids = rig.joints[name]
  const c = [0, 0, 0]
  for (const i of ids) for (let k = 0; k < 3; k++) c[k] += p[i * 3 + k] / ids.length
  return c
}
const boneHead = (p, bone) => jointPos(p, rig.bones[bone].head)
const isUnder = (bone, root) => {
  for (let b = bone; b; b = rig.bones[b].parent) if (b === root) return true
  return false
}
/** 정점별 [어깨 관절 이하 가중치, 쇄골 이하 가중치] (왼/오) */
const armW = { L: new Float64Array(N), R: new Float64Array(N) }
const clavW = { L: new Float64Array(N), R: new Float64Array(N) }
const total = new Float64Array(N)
const regionW = { head: new Float64Array(N), leg: new Float64Array(N) }
for (const [bone, list] of Object.entries(weights)) {
  for (const [i, w] of list) {
    total[i] += w
    for (const s of ['L', 'R']) {
      if (isUnder(bone, `upperarm01.${s}`)) armW[s][i] += w
      else if (isUnder(bone, `clavicle.${s}`)) clavW[s][i] += w
      if (isUnder(bone, `upperleg01.${s}`)) regionW.leg[i] += w
    }
    if (isUnder(bone, 'neck02')) regionW.head[i] += w
  }
}
for (let i = 0; i < N; i++) if (total[i] > 0) for (const a of [armW.L, armW.R, clavW.L, clavW.R, regionW.head, regionW.leg]) a[i] /= total[i]

const boneW = (root) => {
  const w = new Float64Array(N)
  for (const [bone, list] of Object.entries(weights)) if (isUnder(bone, root)) for (const [i, v] of list) w[i] += v
  for (let i = 0; i < N; i++) if (total[i] > 0) w[i] /= total[i]
  return w
}
const legW = { L: boneW('upperleg01.L'), R: boneW('upperleg01.R') }
const footW = { L: boneW('foot.L'), R: boneW('foot.R') }
const foreW = { L: boneW('lowerarm01.L'), R: boneW('lowerarm01.R') }
const LEG_IN_DEG = 5.5 // 다리를 모으는 각도
const ELBOW_DEG = 15 // 앞으로 뻗은 아래팔을 내리는 각도

const ARM_FROM_VERTICAL = 17 // 최종 팔 각도(수직 기준, 도)
const CLAV_DEG = 5
function armAngle(p, s) {
  const a = boneHead(p, `upperarm01.${s}`)
  const b = boneHead(p, `wrist.${s}`)
  return Math.atan2(Math.abs(b[0] - a[0]), a[1] - b[1])
}
const baseAngle = armAngle(base, 'L')
const rotZ = (x, y, c, a) => {
  const cs = Math.cos(a), sn = Math.sin(a)
  return [c[0] + cs * (x - c[0]) - sn * (y - c[1]), c[1] + sn * (x - c[0]) + cs * (y - c[1])]
}
function pose(src) {
  const p = Float64Array.from(src)
  for (const s of ['L', 'R']) {
    // 아래팔: x축 회전
    const el = boneHead(src, `lowerarm01.${s}`)
    // 다리: z축 회전, 발은 되돌려 바닥에 평평하게 둔다
    const hipJ = boneHead(src, `upperleg01.${s}`), an = boneHead(src, `foot.${s}`)
    const legA = (hipJ[0] > 0 ? -1 : 1) * (LEG_IN_DEG * Math.PI) / 180
    const [fx, fy] = rotZ(an[0], an[1], hipJ, legA)
    for (let i = 0; i < N; i++) {
      const o = i * 3
      if (foreW[s][i] > 0) {
        const a = (ELBOW_DEG * Math.PI / 180) * foreW[s][i], y = p[o + 1] - el[1], z = p[o + 2] - el[2]
        p[o + 1] = el[1] + Math.cos(a) * y - Math.sin(a) * z
        p[o + 2] = el[2] + Math.sin(a) * y + Math.cos(a) * z
      }
      if (legW[s][i] > 0) {
        const [x, y] = rotZ(p[o], p[o + 1], hipJ, legA * legW[s][i])
        p[o] = x; p[o + 1] = y
        if (footW[s][i] > 0) { const [qx, qy] = rotZ(x, y, [fx, fy], -legA * footW[s][i]); p[o] = qx; p[o + 1] = qy }
      }
    }
  }
  const out = Float64Array.from(p)
  for (const s of ['L', 'R']) {
    const sh = boneHead(p, `upperarm01.${s}`)
    const cl = boneHead(p, `clavicle.${s}`)
    const dir = sh[0] > 0 ? -1 : 1
    const clav = (dir * CLAV_DEG * Math.PI) / 180
    const arm = dir * (baseAngle - (ARM_FROM_VERTICAL * Math.PI) / 180) - clav
    for (let i = 0; i < N; i++) {
      const wa = armW[s][i], wc = clavW[s][i]
      if (wa + wc === 0) continue
      const x = p[i * 3], y = p[i * 3 + 1]
      const [cx, cy] = rotZ(x, y, cl, clav)
      // 각도 자체를 보간해 관절 부피 손실(candy wrap)을 줄인다
      const [tx, ty] = rotZ(x, y, sh, arm * wa)
      const [ax, ay] = rotZ(tx, ty, cl, clav)
      const wr = 1 - wa - wc
      out[i * 3] = wr * x + wc * cx + wa * ax
      out[i * 3 + 1] = wr * y + wc * cy + wa * ay
    }
  }
  return out
}

// ---------------------------------------------------------------- 사용할 정점만 추리기
const used = new Map()
const tris = []
for (const f of faces) {
  const id = f.idx.map((i) => {
    if (!used.has(i)) used.set(i, used.size)
    return used.get(i)
  })
  tris.push(id[0], id[1], id[2])
  if (id.length === 4) tris.push(id[0], id[2], id[3])
}
const ids = [...used.keys()]
const V = ids.length

const adj = Array.from({ length: V }, () => new Set())
for (let t = 0; t < tris.length; t += 3)
  for (let k = 0; k < 3; k++) {
    adj[tris[t + k]].add(tris[t + ((k + 1) % 3)])
    adj[tris[t + k]].add(tris[t + ((k + 2) % 3)])
  }
const compact = (p) => {
  const out = new Float64Array(V * 3)
  ids.forEach((src, i) => { for (let k = 0; k < 3; k++) out[i * 3 + k] = p[src * 3 + k] * DM_TO_M })
  return out
}

// 마네킹 표면: 가슴 중앙의 세부 돌기를 부드럽게 다듬는다.
const rawBase = compact(base)
// 리그의 breast 관절은 표면 기준점이 아니므로, 가슴에서 가장 앞으로 나온 정점을 직접 찾는다.
const nip = ['L', 'R'].map((s) => {
  const ref = jointPos(base, `breast.${s}____tail`).map((v) => v * DM_TO_M)
  let b = -1
  for (let i = 0; i < V; i++) {
    const x = rawBase[i * 3], y = rawBase[i * 3 + 1]
    if (x * ref[0] < 0 || Math.abs(x) < 0.06 || Math.abs(x) > 0.15 || y > ref[1] + 0.02 || y < ref[1] - 0.14) continue
    if (b < 0 || rawBase[i * 3 + 2] > rawBase[b * 3 + 2]) b = i
  }
  return { id: b, pos: [0, 1, 2].map((k) => rawBase[b * 3 + k]) }
})
const smoothW = new Float64Array(V)
for (let i = 0; i < V; i++)
  for (const { pos: c } of nip) {
    const d = Math.hypot(rawBase[i * 3] - c[0], rawBase[i * 3 + 1] - c[1], rawBase[i * 3 + 2] - c[2])
    smoothW[i] = Math.max(smoothW[i], Math.min(1, Math.max(0, 2.4 - d / 0.026)))
  }
function smoothChest(p) {
  let cur = p
  for (let it = 0; it < 420; it++) {
    const nx = Float64Array.from(cur)
    for (let i = 0; i < V; i++) {
      if (smoothW[i] === 0) continue
      for (let k = 0; k < 3; k++) {
        let s = 0
        for (const j of adj[i]) s += cur[j * 3 + k]
        nx[i * 3 + k] = cur[i * 3 + k] + (s / adj[i].size - cur[i * 3 + k]) * 0.6 * smoothW[i]
      }
    }
    cur = nx
  }
  return cur
}

const finalize = (p) => smoothChest(compact(pose(p)))
const basePosed = finalize(base)
let minY = Infinity, maxY = -Infinity
for (let i = 0; i < V; i++) { minY = Math.min(minY, basePosed[i * 3 + 1]); maxY = Math.max(maxY, basePosed[i * 3 + 1]) }

// ---------------------------------------------------------------- 영역 + 기준점
/** 0 몸통, 1 왼팔, 2 오른팔, 3 머리, 4 다리 */
const region = new Uint8Array(V)
ids.forEach((src, i) => {
  if (armW.L[src] > 0.5) region[i] = 1
  else if (armW.R[src] > 0.5) region[i] = 2
  else if (regionW.head[src] > 0.5) region[i] = 3
  else if (regionW.leg[src] > 0.5) region[i] = 4
})
const posedFull = pose(base)
const P = (i, k) => basePosed[i * 3 + k]
const nearest = (c, ok = () => true) => {
  let b = -1, bd = Infinity
  for (let i = 0; i < V; i++) {
    if (!ok(i)) continue
    const d = Math.hypot(P(i, 0) - c[0], P(i, 1) - c[1], P(i, 2) - c[2])
    if (d < bd) { bd = d; b = i }
  }
  return b
}
const jp = (bone) => boneHead(posedFull, bone).map((v) => v * DM_TO_M)
// 어깨끝점: 어깨 관절 바로 위·바깥쪽 표면
const acro = (s) => { const j = jp(`upperarm01.${s}`); return nearest([j[0] + Math.sign(j[0]) * 0.028, j[1] + 0.08, j[2]]) }
const lateral = (j) => nearest([j[0] + Math.sign(j[0]) * 0.05, j[1], j[2]], (i) => region[i] === 1 || region[i] === 2)
const crotch = (() => {
  // 두 다리 사이 정중선에서 가장 낮은 몸 정점
  let b = -1, by = Infinity
  for (let i = 0; i < V; i++) if (Math.abs(P(i, 0)) < 0.004 && P(i, 1) > minY + 0.4 && P(i, 1) < by) { by = P(i, 1); b = i }
  return b
})()
const mid = (y, front) => {
  let b = -1, bs = Infinity
  for (let i = 0; i < V; i++) {
    if (Math.abs(P(i, 0)) > 0.006 || region[i] !== 0) continue
    if (front !== P(i, 2) > 0) continue
    const s = Math.abs(P(i, 1) - y)
    if (s < bs) { bs = s; b = i }
  }
  return b
}
const chestY = (basePosed[nip[0].id * 3 + 1] + basePosed[nip[1].id * 3 + 1]) / 2
const crotchY = P(crotch, 1)
const neckC = jp('neck01')
const landmarks = {
  acromionL: acro('L'), acromionR: acro('R'),
  elbowL: lateral(jp('lowerarm01.L')), elbowR: lateral(jp('lowerarm01.R')),
  wristL: lateral(jp('wrist.L')), wristR: lateral(jp('wrist.R')),
  crotch,
  chestBack: mid(chestY, false),
  chestFront: mid(chestY, true),
  waist: mid(crotchY + (chestY - crotchY) * 0.62, false),
  hip: mid(crotchY + 0.075, false),
  neckBack: mid(neckC[1] + 0.035, false),
  neckFront: mid(neckC[1] - 0.02, true),
}

// ---------------------------------------------------------------- GLB 쓰기
function normals(p) {
  const n = new Float32Array(V * 3)
  for (let t = 0; t < tris.length; t += 3) {
    const [a, b, c] = [tris[t] * 3, tris[t + 1] * 3, tris[t + 2] * 3]
    const u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]]
    const v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]]
    const x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    for (const q of [a, b, c]) for (let k = 0; k < 3; k++) n[q + k] += x[k]
  }
  for (let i = 0; i < V; i++) {
    const l = Math.hypot(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]) || 1
    for (let k = 0; k < 3; k++) n[i * 3 + k] /= l
  }
  return n
}
const shifted = Float32Array.from(basePosed, (v, i) => (i % 3 === 1 ? v - minY : v))

const doc = new Document()
const buffer = doc.createBuffer()
const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer)
const prim = doc.createPrimitive()
  .setIndices(acc('SCALAR', Uint16Array.from(tris)))
  .setAttribute('POSITION', acc('VEC3', shifted))
  .setAttribute('NORMAL', acc('VEC3', normals(basePosed)))
  .setAttribute('_REGION', acc('SCALAR', Float32Array.from(region)))
  .setMaterial(doc.createMaterial('mannequin').setBaseColorFactor([0.8, 0.8, 0.79, 1]).setRoughnessFactor(0.7).setMetallicFactor(0))
const targetNames = []
for (const [name, { inc, dec }] of Object.entries(params)) {
  for (const [suffix, d] of [['inc', inc], ['dec', dec]]) {
    const p = finalize(add(base, d))
    const delta = new Float32Array(V * 3)
    for (let i = 0; i < delta.length; i++) {
      const v = p[i] - basePosed[i]
      delta[i] = Math.abs(v) < 1e-6 ? 0 : v
    }
    prim.addTarget(doc.createPrimitiveTarget(`${name}_${suffix}`).setAttribute('POSITION', acc('VEC3', delta).setSparse(true)))
    targetNames.push(`${name}_${suffix}`)
  }
}
const extras = {
  targetNames,
  landmarks,
  source: 'MakeHuman base mesh hm08 + targets (CC0 1.0)',
  armAngleDeg: ARM_FROM_VERTICAL,
}
const mesh = doc.createMesh('Mannequin').addPrimitive(prim).setWeights(targetNames.map(() => 0)).setExtras(extras)
doc.createScene().addChild(doc.createNode('Mannequin').setMesh(mesh))
doc.getRoot().getAsset().copyright = 'MakeHuman assets, CC0 1.0 Universal'
fs.mkdirSync(path.dirname(OUT), { recursive: true })
await new NodeIO().write(OUT, doc)

const L = (k) => landmarks[k]
const dist = (a, b) => Math.hypot(P(a, 0) - P(b, 0), P(a, 1) - P(b, 1), P(a, 2) - P(b, 2)) * 100
console.log({
  vertices: V, triangles: tris.length / 3, bytes: fs.statSync(OUT).size,
  height: ((maxY - minY) * 100).toFixed(1),
  shoulder: dist(L('acromionL'), L('acromionR')).toFixed(1),
  arm: (dist(L('acromionL'), L('elbowL')) + dist(L('elbowL'), L('wristL'))).toFixed(1),
  inseam: ((crotchY - minY) * 100).toFixed(1),
  baseArmAngle: ((baseAngle * 180) / Math.PI).toFixed(1),
  chestAboveFloor: ((chestY - minY) * 100).toFixed(1), landmarks,
})
