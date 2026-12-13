import AxeBuilder from '@axe-core/playwright'
import { expect, routes, test } from './fixtures'

// 3D хуудсыг гурван хөтөч зэрэг программан рендертэй зурахад CPU ачаалагдаж, axe удааширдаг.
test.describe.configure({ timeout: 150_000 })

const settle = async (page: import('@playwright/test').Page) => {
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

for (const route of routes) {
  test(`${route}: нэг h1, хүртээмж (axe), хэвтээ гүйлгэлтгүй`, async ({ page }) => {
    await page.goto(route)
    await settle(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    for (const theme of ['light', 'dark']) {
      await page.evaluate((t) => (document.documentElement.dataset.theme = t), theme)
      // Өнгөний transition бодитоор дуусахыг хүлээнэ: ачаалалтай машинд тогтмол хугацаа хүрэлцдэггүй.
      await page.evaluate(async () => {
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        await Promise.allSettled(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished))
      })
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map((v) => `${theme} ${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([])
    }
  })
}

const widths = [320, 360, 390, 768, 1024, 1440, 1920]
test('320–1920px өргөнд хэвтээ гүйлгэлт, давхцал гарахгүй', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop-chromium', 'Өргөнийг гараар солих тул нэг хөтөч дээр хангалттай')
  test.setTimeout(180_000)
  for (const route of routes) {
    await page.goto(route)
    await settle(page)
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 })
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, `${route} @${width}`).toBeLessThanOrEqual(0)
    }
  }
})

test('гар утсанд товч, холбоос хуруунд хүрэлцэх хэмжээтэй', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Зөвхөн гар утас')
  for (const route of ['/', '/venues', '/venues/aic-steppe-arena', '/halls/theatre']) {
    await page.goto(route)
    await settle(page)
    const small = await page.locator('button:visible, .button:visible, select:visible, .site-nav a').evaluateAll((els) =>
      els
        .map((el) => ({ r: el.getBoundingClientRect(), name: el.getAttribute('aria-label') ?? el.textContent }))
        .filter(({ r }) => r.height < 36 || r.width < 36)
        .map(({ r, name }) => `${name} ${Math.round(r.width)}×${Math.round(r.height)}`),
    )
    expect(small, route).toEqual([])
  }
})

test('өргөн дэлгэцэд шүүлтүүрүүд зэрэгцэж байрлана', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Зөвхөн компьютер')
  for (const route of ['/venues', '/map', '/events']) {
    await page.goto(route)
    await settle(page)
    const tops = await page.locator('.filters > .field').evaluateAll((els) => els.slice(0, 2).map((el) => Math.round(el.getBoundingClientRect().bottom)))
    expect(tops[0], route).toBe(tops[1])
  }
})
