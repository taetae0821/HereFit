/**
 * 상품 이미지와 배너를 3D 피팅 엔진으로 렌더링한다. (개발 서버가 떠 있어야 한다)
 *   npm run dev            # 다른 터미널
 *   npm run render:assets  [-- 이름필터]
 * CHROME_PATH, STUDIO_URL 환경변수로 실행 파일과 주소를 바꿀 수 있다.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import puppeteer from 'puppeteer-core'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const URL_ = process.env.STUDIO_URL ?? 'http://localhost:5173/studio.html'
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const only = process.argv[2]

const A = { height: 178, shoulder: 45, chest: 95, waist: 79, hip: 95, arm: 58.5, inseam: 80 }
const B = { height: 170, shoulder: 41, chest: 88, waist: 72, hip: 93, arm: 55, inseam: 77 }
const C = { height: 182, shoulder: 48, chest: 106, waist: 94, hip: 104, arm: 60, inseam: 81 }
const products = JSON.parse(fs.readFileSync(path.join(root, 'tools/product-shots.json'), 'utf8'))
const look = (out) => { const p = products.find((x) => x.out === out); return { category: p.category, spec: p.spec, color: p.color } }
const denim = look('wide-denim-1'), tee = look('basic-tee-1')
const BG = '#e9e8e4'

const jobs = []
for (const p of products) {
  const g = { category: p.category, spec: p.spec, color: p.color }
  const pants = p.category === 'PANTS'
  const long = !pants && p.category !== 'TSHIRT'
  jobs.push({
    out: `products/${p.out}.webp`, w: 960, h: 1200,
    shot: {
      bg: BG, light: 1.04,
      camera: pants ? { pos: [0, 0.75, 6], look: [0, 0.535, 0], fov: 12.2 } : { pos: [0, 1.35, 6], look: [0, long ? 1.14 : 1.15, 0], fov: long ? 10.4 : 9.2 },
      figures: [{ m: A, hideBody: true, yaw: pants ? 18 : 0, ...(pants ? { bottom: g } : { top: g }) }],
    },
  }, {
    out: `products/${p.out}-worn.webp`, w: 960, h: 1200,
    shot: {
      bg: BG, floor: true, light: 1.04,
      camera: { pos: [0, 1.15, 6.4], look: [0, 0.92, 0], fov: 17.2 },
      figures: [{ m: A, yaw: 24, top: pants ? tee : g, bottom: pants ? g : denim }],
    },
  })
}
jobs.push({
  out: 'editorial/hero.webp', w: 2400, h: 1200,
  shot: {
    bg: '#dedad2', gobo: true,
    camera: { pos: [0.1, 1.28, 4.6], look: [-0.42, 1.2, 0], fov: 16 },
    figures: [
      { m: A, x: -0.02, z: 0.15, yaw: -18, bodyColor: '#d9d4cb', top: look('zip-blouson-1'), bottom: denim },
      { m: B, x: 0.62, z: -0.35, yaw: -38, bodyColor: '#d9d4cb', top: look('heavy-over-tee-2'), bottom: look('wide-denim-2') },
    ],
  },
}, {
  out: 'editorial/hero-mobile.webp', w: 1080, h: 1350,
  shot: {
    bg: '#dedad2', gobo: true,
    camera: { pos: [0.1, 1.25, 4.6], look: [0.0, 1.08, 0], fov: 21 },
    figures: [{ m: A, yaw: -16, bodyColor: '#d9d4cb', top: look('zip-blouson-1'), bottom: denim }],
  },
}, {
  out: 'editorial/sizes.webp', w: 2000, h: 1250,
  shot: {
    bg: '#e4e3df', floor: true, light: 1.02,
    camera: { pos: [0, 1.2, 7], look: [0, 0.93, 0], fov: 17.5 },
    figures: [[B, -0.95, 14], [A, 0, 0], [C, 0.98, -14]].map(([m, x, yaw]) => ({ m, x, yaw, top: tee, bottom: denim })),
  },
})

const list = jobs.filter((j) => !only || j.out.includes(only))
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] })
let next = 0
async function lane() {
  const page = await (await browser.createBrowserContext()).newPage()
  page.on('pageerror', (e) => console.error(e.message))
  await page.goto(URL_)
  await page.waitForFunction(() => !!window.setShot)
  while (next < list.length) {
    const j = list[next++]
    await page.setViewport({ width: j.w, height: j.h })
    await page.evaluate((s) => window.setShot(s), j.shot)
    await page.waitForFunction(() => window.shotReady, { timeout: 30000 })
    const file = path.join(root, 'public/images', j.out)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    await page.screenshot({ path: file, type: 'webp', quality: 86 })
  }
}
await Promise.all(Array.from({ length: 3 }, lane))
await browser.close()
console.log(`${list.length}장 렌더링 완료`)
