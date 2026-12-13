/**
 * Дотоод бүх хуудсаар явж, дараа нь гадаад холбоос бүрийг ангилна.
 * npm run build && npm run test:links   (сүлжээ шаардана, 10 орчим минут)
 *
 * Гарц: docs/LINK_AUDIT.md. Дотоод эвдрэл эсвэл гадаад 404, 410, DNS алдаа байвал код 1.
 */
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const PORT = '4174'
const origin = `http://localhost:${PORT}`
const server = spawn(process.execPath, ['scripts/serve-dist.mjs'], { env: { ...process.env, PORT } })
await new Promise((resolve) => server.stdout.once('data', resolve))

const browser = await chromium.launch()
const page = await browser.newPage()
await page.route(/tile\.openstreetmap\.org/, (r) => r.abort())
const queue = ['/', '/venues', '/map', '/events', '/panorama', '/register', '/favorites', '/about', '/help', '/privacy', '/terms']
const seen = new Set(queue)
const external = new Map()
const internalBroken = []

while (queue.length) {
  const path = queue.shift()
  await page.goto(origin + path)
  await page.locator('h1').first().waitFor()
  await page.locator('.skeleton').first().waitFor({ state: 'detached' })
  if (path.startsWith('/venues?') || path === '/venues')
    for (let more; (more = page.getByRole('button', { name: /^Дараагийн/ })), await more.count(); ) await more.click()
  if ((await page.locator('h1').first().textContent()) === 'Хуудас олдсонгүй') internalBroken.push(path)
  for (const href of await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.href))) {
    const url = new URL(href)
    if (url.origin === origin) {
      // Шүүлтүүрийн хослол төгсгөлгүй тул лавлахыг шүүлтгүй нэг удаа л үзнэ.
      if (seen.has(url.pathname)) continue
      seen.add(url.pathname)
      // 3D хуудсыг нээх нь удаан; тэдгээрийн зам, загварын ID-г unit тест шалгана.
      if (!url.pathname.endsWith('/seats') && !url.pathname.startsWith('/halls/')) queue.push(url.pathname)
    } else if (url.protocol.startsWith('http') && !external.has(href)) external.set(href, path)
  }
}
await browser.close()
server.kill()

const raw = Object.fromEntries(['osm', 'wikidata'].map((n) => [n, JSON.parse(readFileSync(`data/raw/${n}.json`, 'utf8')).items]))
const groups = { ok: [], redirect: [], denied: [], timeout: [], manual: [], broken: [] }
const local = { osm: [], wikidata: [], google: [] }
const live = []
for (const [href, from] of external) {
  const osm = /openstreetmap\.org\/((?:node|way|relation)\/\d+)/.exec(href)?.[1]
  const entity = /wikidata\.org\/(?:wiki|entity)\/(Q\d+)/.exec(href)?.[1]
  // Хэдэн зуун ижил төрлийн холбоосоор олон нийтийн серверийг ачаалахгүй: татсан хуулбартай тулгана.
  if (osm && raw.osm[osm]) local.osm.push(href)
  else if (entity && raw.wikidata[entity]) local.wikidata.push(href)
  else if (href.includes('google.com/maps/search')) local.google.push(href)
  else live.push({ href, from })
}
for (const [kind, list] of Object.entries(local))
  for (const href of [...new Set([0, list.length >> 1, list.length - 1])].map((i) => list[i]).filter(Boolean))
    live.push({ href, from: `${kind} түүвэр` })

const bare = (href) => {
  const u = new URL(href)
  return u.host.replace(/^www\./, '') + decodeURI(u.pathname).replace(/\/$/, '') + u.search
}
/** Хугацаа нь дууссан домэйн ихэвчлэн ийм сайт руу шилждэг: 200 хариу өгсөн ч эвдэрсэн. */
const PARKED = /expireddomains|sedo\.com|dan\.com$|afternic|hugedomains|parkingcrew/
async function classify(href) {
  let last
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(href, {
        signal: AbortSignal.timeout(25_000),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-check/1.0)' },
      })
      await res.body?.cancel()
      if (PARKED.test(new URL(res.url).host)) return ['broken', 'домэйн зарагдаж байна']
      if (res.ok) return bare(res.url) === bare(href) ? ['ok', res.status] : ['redirect', `→ ${res.url}`]
      if ([401, 403, 429, 451].includes(res.status)) return ['denied', res.status]
      if ([404, 410].includes(res.status)) return ['broken', res.status]
      last = ['manual', res.status]
    } catch (e) {
      const code = e.cause?.code ?? e.name
      if (/Timeout|TIMEDOUT/i.test(code)) last = ['timeout', code]
      else if (code === 'ENOTFOUND') last = ['broken', 'домэйн олдсонгүй']
      else last = ['manual', code]
    }
  }
  return last
}
// Нэг host руу зэрэг нэг л хүсэлт.
const hosts = Map.groupBy(live, (l) => new URL(l.href).host)
const lanes = [...hosts.values()]
await Promise.all(
  Array.from({ length: 12 }, async () => {
    for (let lane; (lane = lanes.pop()); )
      for (const link of lane) {
        const [kind, detail] = await classify(link.href)
        groups[kind].push({ ...link, detail })
      }
  }),
)

const names = {
  ok: 'Ажиллаж байна',
  redirect: 'Өөр хаяг руу шилждэг',
  denied: 'Автомат хандалтыг хориглосон (эвдэрсэн гэсэн үг биш)',
  timeout: 'Хугацаанд хариу өгөөгүй',
  manual: 'Гараар шалгах (TLS, серверийн алдаа)',
  broken: 'Эвдэрсэн',
}
const locals = local.osm.length + local.wikidata.length
const lines = [
  '# Холбоосын шалгалт',
  '',
  `> \`npm run test:links\` үүсгэнэ. Гараар бүү зас. Шалгасан: ${new Date().toISOString().slice(0, 10)}`,
  '',
  `- Дотоод: **${seen.size} хаяг**, эвдэрсэн **${internalBroken.length}**.`,
  `- Гадаад: **${external.size} холбоос**.`,
  `  - ${locals} нь OSM, Wikidata-ийн объект: ID нь татсан хуулбарт байгааг тулгасан, төрөл бүрээс 3-ыг сүлжээгээр шалгасан.`,
  `  - ${local.google.length} нь Google Maps-ийн ижил загварын хайлтын холбоос: 3-ыг шалгасан.`,
  `  - Бусад ${external.size - locals - local.google.length}-ыг бүгдийг сүлжээгээр шалгасан.`,
  '',
  '| Ангилал | Тоо |',
  '|---|---:|',
  ...Object.entries(names).map(([k, n]) => `| ${n} | ${groups[k].length} |`),
  ...Object.entries(names).flatMap(([k, n]) =>
    k === 'ok' || !groups[k].length ? [] : ['', `## ${n}`, '', '| Холбоос | Үр дүн | Хаана |', '|---|---|---|', ...groups[k].map((l) => `| ${l.href} | ${l.detail} | \`${l.from}\` |`)],
  ),
  '',
]
writeFileSync('docs/LINK_AUDIT.md', lines.join('\n'))
console.log(lines.slice(4, 19).join('\n'))
if (internalBroken.length || groups.broken.length) {
  console.error([...internalBroken, ...groups.broken.map((l) => `${l.detail} ${l.href} (${l.from})`)].join('\n'))
  process.exit(1)
}
