/** Дотоод бүх route болон өгөгдөл, код дахь гадаад холбоосыг шалгана. Сүлжээ шаардлагатай: npm run build && npm run test:links */
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'

const PORT = '4174'
const origin = `http://localhost:${PORT}`
const server = spawn(process.execPath, ['scripts/serve-dist.mjs'], { env: { ...process.env, PORT } })
await new Promise((resolve) => server.stdout.once('data', resolve))

const browser = await chromium.launch()
const page = await browser.newPage()
await page.route('https://tile.openstreetmap.org/**', (r) => r.abort())
const queue = ['/', '/venues?region=Улаанбаатар', '/map', '/events', '/favorites', '/about', '/help', '/privacy', '/terms']
const seen = new Set(queue)
const external = new Map()
const broken = []

while (queue.length) {
  const path = queue.shift()
  await page.goto(origin + path)
  await page.locator('h1').first().waitFor()
  await page.locator('.skeleton').waitFor({ state: 'detached' })
  for (let more; (more = page.getByRole('button', { name: /^Дараагийн/ })), await more.count(); ) await more.click()
  if ((await page.locator('h1').textContent()) === 'Хуудас олдсонгүй') broken.push(`404 дотоод: ${path}`)
  for (const href of await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.href))) {
    const url = new URL(href)
    if (url.origin === origin) {
      const next = url.pathname + (url.pathname === '/venues' ? url.search : '')
      if (!seen.has(next)) {
        seen.add(next)
        // 3D хуудсыг нээх нь удаан тул ID-гийн зөвийг unit тест шалгана.
        if (!next.endsWith('/seats')) queue.push(decodeURI(next))
      }
    } else if (url.protocol.startsWith('http')) external.set(href, path)
  }
}
await browser.close()
server.kill()

// OSM объект, Google хайлтын холбоосууд ижил загвартай: нэгийг нь төлөөлүүлж, бусдын серверийг ачаалахгүй.
const sampled = new Map()
for (const [href, from] of external) {
  const family = /openstreetmap\.org\/(node|way|relation)\//.exec(href)?.[1] ?? (href.includes('google.com/maps/search') ? 'google' : href)
  if (!sampled.has(family)) sampled.set(family, { href, from })
}
await Promise.all(
  [...sampled.values()].map(async ({ href, from }) => {
    let result
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(href, { signal: AbortSignal.timeout(30_000), headers: { 'User-Agent': 'Mozilla/5.0 (link check)' } })
        result = res.status
        if (res.ok) return
      } catch (e) {
        result = e.cause?.code ?? e.name
      }
    }
    broken.push(`${result} гадаад: ${href} (${from})`)
  }),
)
console.log(`Дотоод ${seen.size} хаяг, гадаад ${external.size} холбоос (${sampled.size} шалгасан). Эвдэрсэн: ${broken.length}`)
if (broken.length) {
  console.error(broken.join('\n'))
  process.exit(1)
}
