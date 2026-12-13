import { test as base, expect, type Page } from '@playwright/test'

const TILE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mO8+Pj7fwAJAQPV2pKZZAAAAABJRU5ErkJggg==',
  'base64',
)

/**
 * Playwright WebKit дээр screenshot авах бүрдээ <style> шахдаг бөгөөд манай CSP түүнийг хааж нэг мессеж гаргадаг
 * (програм өөрөө 0 алдаатайг тусад нь шалгасан). Авсан screenshot-ын тоогоор л ийм мессежийг зөвшөөрнө.
 */
const screenshots = new WeakMap<Page, number>()
const INJECTED_STYLE = 'console: Refused to apply a stylesheet because its hash'

/** Тест бүрийн төгсгөлд console алдаа 0 байхыг шалгана. OSM серверийг ачаалахгүйн тулд тайлыг орлуулна. */
export const test = base.extend<{ problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = []
      page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`))
      page.on('console', (m) => {
        if (m.type() === 'error') problems.push(`console: ${m.text()}`)
      })
      page.on('response', (r) => {
        if (r.status() >= 400) problems.push(`HTTP ${r.status()}: ${r.url()}`)
      })
      await page.route('https://tile.openstreetmap.org/**', (route) => route.fulfill({ contentType: 'image/png', body: TILE }))
      await use(problems)
      let allowed = screenshots.get(page) ?? 0
      expect(problems.filter((p) => !(p.startsWith(INJECTED_STYLE) && allowed-- > 0))).toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

export const sceneReady = (page: Page) => expect(page.locator('.scene')).toHaveAttribute('data-ready', 'true', { timeout: 20_000 })

/** 3D canvas-ийн зураг: харагдац үнэхээр өөрчлөгдсөнийг шалгана. Хөдөлгөөн зогсохыг хүлээнэ. */
export async function sceneImage(page: Page): Promise<string> {
  let last = ''
  await expect
    .poll(
      async () => {
        screenshots.set(page, (screenshots.get(page) ?? 0) + 1)
        const next = (await page.locator('.scene canvas').screenshot()).toString('base64')
        const stable = next === last
        last = next
        return stable
      },
      { intervals: [400], timeout: 30_000 },
    )
    .toBe(true)
  return last
}

export const routes = [
  '/',
  '/venues',
  '/venues?region=Улаанбаатар&category=museum',
  '/venues/aic-steppe-arena',
  '/venues/ug-arena',
  '/venues/dramiin-teatr/seats',
  '/halls/stadium',
  '/halls/banquet?compare=V-1-1,T-2-3',
  '/map',
  '/venues?category=sport&hall=1',
  '/halls/ug-arena?config=boxing',
  '/venues/tuv-tsengeldekh/seats?config=concert',
  '/events',
  '/events?demo=1&view=calendar',
  '/events?demo=1&view=map',
  '/register',
  '/panorama',
  '/favorites',
  '/about',
  '/help',
  '/privacy',
  '/terms',
  '/missing-page',
]
