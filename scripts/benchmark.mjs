/**
 * 3D engine-ийн хурд: 100 – 20,000 суудал. npm run benchmark
 * Төхөөрөмжийн бодит GPU болон GPU-гүй (SwiftShader) хоёр горимд, дэлгэцийн хоёр хэмжээгээр.
 */
import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import os from 'node:os'
import { createServer } from 'vite'

const COUNTS = [100, 500, 1000, 5000, 10_000, 20_000]
const FRAMES = Number(process.env.FRAMES ?? 60)
const modes = [
  { name: 'GPU', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] },
  { name: 'GPU-гүй', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
]
const screens = [
  { name: 'гар утас 412×370 @2', width: 412, height: 370, ratio: 2 },
  { name: 'компьютер 690×516 @1', width: 690, height: 516, ratio: 1 },
]
const server = await createServer({ server: { port: 4177 }, logLevel: 'error' })
await server.listen()
const rows = []
for (const mode of modes) {
  const browser = await chromium.launch({ channel: process.env.CHANNEL, args: mode.args })
  for (const screen of screens) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 800 }, deviceScaleFactor: screen.ratio })
    await page.goto('http://localhost:4177/tools/benchmark/index.html')
    await page.waitForFunction(() => 'measure' in window, null, { timeout: 60_000 })
    await page.evaluate(([w, h]) => window.measure(100, 4, w, h), [screen.width, screen.height]) // халаалт: shader, модуль
    for (const seats of COUNTS) {
      const r = await page.evaluate(([n, f, w, h]) => window.measure(n, f, w, h), [seats, mode.name === 'GPU' ? FRAMES : Math.min(FRAMES, 20), screen.width, screen.height])
      rows.push({ mode: mode.name, screen: screen.name, ...r })
      console.log(mode.name, screen.name, seats, `${r.frameMs.median.toFixed(1)} мс`, `${(1000 / r.frameMs.median).toFixed(0)} fps`)
    }
    await page.close()
  }
  await browser.close()
}
await server.close()
const machine = { os: `${os.type()} ${os.release()}`, cpu: os.cpus()[0].model.trim(), cores: os.cpus().length, memoryGb: Math.round(os.totalmem() / 2 ** 30), date: new Date().toISOString().slice(0, 10), frames: FRAMES }
writeFileSync('.benchmark.json', JSON.stringify({ machine, rows }, null, 2))
console.log(machine, [...new Set(rows.map((r) => r.gpu))])
console.table(rows.map((r) => ({
  горим: r.mode, дэлгэц: r.screen, суудал: r.seats, 'эхлэх мс': Math.round(r.initMs), 'байгуулах мс': Math.round(r.buildMs), 'эхний кадр мс': Math.round(r.firstFrameMs),
  'кадр мс': +r.frameMs.median.toFixed(1), 'p95 мс': +r.frameMs.p95.toFixed(1), fps: Math.round(1000 / r.frameMs.median), 'товших мс': +r.tapMs.toFixed(1),
  'зурах дуудлага': r.drawCalls, гурвалжин: r.triangles, 'GPU МБ': +(r.gpuBytes / 2 ** 20).toFixed(1),
})))
