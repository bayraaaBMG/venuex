/** Engine-ээс жишээ 360 зураг, GLB үүсгэж public/media, src/data/media.json-д бичнэ: npm run media:demo */
import { chromium } from '@playwright/test'
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { createServer } from 'vite'

const VERSION = 1
const server = await createServer({ server: { port: 4176 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
const page = await browser.newPage()
page.on('pageerror', (e) => console.error(e))
await page.goto('http://localhost:4176/tools/demo-media/index.html')
await page.waitForFunction(() => 'exportMedia' in window, null, { timeout: 60_000 })
const out = await page.evaluate(() => window.exportMedia())
await browser.close()
await server.close()

mkdirSync('public/media', { recursive: true })
const createdAt = new Date().toISOString().slice(0, 10)
const save = ({ data, ...meta }, extension, extra) => {
  const bytes = Buffer.from(data, 'base64')
  const file = `/media/${meta.id}-v${VERSION}.${extension}`
  writeFileSync(`public${file}`, bytes)
  console.log(file, `${(bytes.length / 1024).toFixed(0)} KB`)
  return {
    ...meta, version: VERSION, file, sizeBytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'),
    author: 'VenueX', license: 'VenueX-ийн engine-ээс үүсгэсэн DEMO зураглал', createdAt, layoutId: out.layoutId, status: 'DEMO', ...extra,
  }
}
const round = (_, v) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v)
const manifest = {
  coordinateSystem: { unit: 'metre', up: 'y', handedness: 'right', forward: '-z' },
  panoramas: out.panoramas.map((p) => save(p, 'webp', { projection: 'equirectangular' })),
  models: [save(out.model, 'glb', { format: 'glb', scale: 1 })],
}
writeFileSync('src/data/media.json', JSON.stringify(manifest, round, 2) + '\n')
