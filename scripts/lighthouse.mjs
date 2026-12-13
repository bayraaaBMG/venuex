/**
 * Lighthouse 12 (Node 22.14-тэй тохирох хувилбар). devDependency-д оруулаагүй: npx түр татна.
 * Ажиллуулах: npm run build && npm run test:lighthouse
 */
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'

const PORT = '4175'
const RUNS = Number(process.env.RUNS ?? 3)
const server = spawn(process.execPath, ['scripts/serve-dist.mjs'], { env: { ...process.env, PORT } })
await new Promise((resolve) => server.stdout.once('data', resolve))
mkdirSync('.lighthouse', { recursive: true })
const pages = process.env.PAGES?.split(',') ?? ['/', '/venues', '/venues/aic-steppe-arena', '/halls/theatre', '/halls/ug-arena', '/map', '/events', '/panorama']
const rows = []
for (const preset of process.env.PRESETS?.split(',') ?? ['mobile', 'desktop']) {
  for (const path of pages) {
    const out = `.lighthouse/${preset}${path.replaceAll('/', '_')}.json`
    const args = ['--yes', 'lighthouse@12.8.2', `${process.env.TLS_DIR ? 'https' : 'http'}://localhost:${PORT}${path}`, '--quiet', '--output=json', `--output-path=${out}`, '--only-categories=performance,accessibility,best-practices,seo', `--chrome-flags="--headless=new ${process.env.TLS_DIR ? '--ignore-certificate-errors ' : ''}${process.env.CHROME_FLAGS ?? ''}"`]
    if (preset === 'desktop') args.push('--preset=desktop')
    const runs = []
    for (let attempt = 0; runs.length < RUNS && attempt < RUNS + 3; attempt++) {
      rmSync(out, { force: true }) // өмнөх гүйлтийн тайланг шинэ мэт уншихгүй
      try {
        execFileSync('npx', args, { stdio: 'pipe', shell: true })
      } catch {
        // Windows дээр Chrome-ийн түр хавтас устгах үед EPERM гардаг; тайлан аль хэдийн бичигдсэн байна.
      }
      if (!existsSync(out)) continue
      const report = JSON.parse(readFileSync(out, 'utf8'))
      if (!report.runtimeError) runs.push(report) // NO_NAVSTART зэрэг хэмжилтийн алдааг тооцохгүй
    }
    if (!runs.length) throw new Error(`${preset} ${path}: Lighthouse хэмжиж чадсангүй`)
    runs.sort((x, y) => x.categories.performance.score - y.categories.performance.score)
    const r = runs[Math.floor(runs.length / 2)] // медиан
    const score = (id) => Math.round((r.categories[id].score ?? 0) * 100)
    rows.push({
      төхөөрөмж: preset, хуудас: path, perf: score('performance'), доод: Math.round(runs[0].categories.performance.score * 100), гүйлт: runs.length, a11y: score('accessibility'), best: score('best-practices'), seo: score('seo'),
      LCP: r.audits['largest-contentful-paint'].displayValue, TBT: r.audits['total-blocking-time'].displayValue, CLS: r.audits['cumulative-layout-shift'].displayValue,
    })
  }
}
server.kill()
console.table(rows)
