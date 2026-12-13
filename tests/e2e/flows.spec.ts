import { expect, sceneImage, sceneReady, test } from './fixtures'

// 3D тестүүд CI болон headless орчинд программан (SwiftShader) рендертэй тул удаан.
test.describe.configure({ timeout: 150_000 })

const isPhone = (width: number | undefined) => (width ?? 0) < 820

test('нүүр → суудал сонгох → 3D харагдац', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Суудлаа мэдэрч сонго')
  const readout = page.locator('.hero-readout')
  await expect(readout).toContainText('6-р эгнээ, 5-р суудал')
  const plan = page.locator('.hero-plan > svg')
  const box = (await plan.boundingBox())!
  await plan.click({ position: { x: box.width / 2, y: box.height * 0.87 } })
  await expect(readout).not.toContainText('6-р эгнээ, 5-р суудал')
  const picked = (await readout.locator('span').first().textContent())!
  await page.getByRole('link', { name: 'Эндээс 3D-ээр харах' }).click()
  await expect(page).toHaveURL(/\/halls\/theatre\?seat=D-\d+-\d+$/)
  await sceneReady(page)
  await expect(page.getByTestId('selected-seat')).toHaveText(`Амфитеатр, ${picked}`)
})

test('хайлт, шүүлт, дэлгэрэнгүй, Back товч', async ({ page }) => {
  await page.goto('/venues')
  await page.getByRole('searchbox').fill('драмын')
  await page.getByLabel('Аймаг, нийслэл').selectOption('Улаанбаатар')
  await expect(page.getByRole('status')).toHaveText('1 газар олдлоо')
  await page.getByRole('link', { name: 'Улсын драмын эрдмийн театр' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Улсын драмын эрдмийн театр')
  await expect(page).toHaveTitle(/Улсын драмын эрдмийн театр/)
  await page.goBack()
  await expect(page.getByRole('searchbox')).toHaveValue('драмын')
})

test('хурдан дараалсан шүүлт алдагдахгүй, хайлтын үгийн дунд засвар хийж болно', async ({ page }) => {
  await page.goto('/venues')
  const search = page.getByRole('searchbox')
  await search.click()
  await page.keyboard.type('театр')
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
  await page.keyboard.type('123')
  await expect(search).toHaveValue('те123атр')

  // React дахин зурахаас өмнө хоёр талбар өөрчлөгдөх: удаан утасны нөхцөл.
  await search.fill('')
  await page.evaluate(() => {
    const change = (selector: string, value: string, type: string) => {
      const el = document.querySelector(selector)!
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, value)
      el.dispatchEvent(new Event(type, { bubbles: true }))
    }
    change('input[type=search]', 'драмын', 'input')
    change('.filters select', 'theatre', 'change')
  })
  await expect(page).toHaveURL((url) => url.searchParams.get('q') === 'драмын' && url.searchParams.get('category') === 'theatre')
  await expect(search).toHaveValue('драмын')
})

test('суудал солих, тайз солих, халхлалт, харьцуулалт, холбоос хуваалцах', async ({ page }) => {
  await page.goto('/venues/dramiin-teatr/seats')
  await sceneReady(page)
  await expect(page.getByText('DEMO загвар', { exact: true })).toBeVisible()
  await expect(page.getByText(/бодит суудлын байрлал биш/)).toBeVisible()
  const first = await sceneImage(page)

  // Баганын ард байх амфитеатрын суудал.
  await page.getByRole('combobox', { name: 'Сектор' }).selectOption('D')
  await page.getByRole('combobox', { name: 'Эгнээ' }).selectOption('4')
  await page.getByRole('combobox', { name: 'Суудал' }).selectOption('3')
  await expect(page.getByTestId('selected-seat')).toHaveText('Амфитеатр, 4-р эгнээ, 3-р суудал')
  await expect(page.getByText(/Халхалж байгаа: багана \d+%/)).toBeVisible()
  expect(await sceneImage(page)).not.toBe(first)

  const distance = await page.getByTestId('distance').textContent()
  await page.getByRole('button', { name: 'Харьцуулалтад нэмэх' }).click()
  await page.getByLabel('Тайзны байрлал').selectOption('thrust')
  await expect(page.getByTestId('distance')).not.toHaveText(distance!)
  await page.getByRole('combobox', { name: 'Сектор' }).selectOption('E')
  await page.getByRole('button', { name: 'Харьцуулалтад нэмэх' }).click()
  const cards = page.getByRole('region', { name: 'Суудал харьцуулах' }).getByRole('listitem')
  await expect(cards).toHaveCount(2)
  await expect(cards.locator('img')).toHaveCount(2)

  await page.reload()
  await expect(cards).toHaveCount(2)
  await expect(page.getByLabel('Тайзны байрлал')).toHaveValue('thrust')
  await expect(page.getByTestId('selected-seat')).toContainText('Тагт')
})

test('3D удирдлага: эргүүлэх, ойртуулах, тойм, үзэгч нуух, чирэх', async ({ page }) => {
  await page.goto('/halls/cinema')
  await sceneReady(page)
  let last = await sceneImage(page)
  const changed = async (label: string) => {
    const next = await sceneImage(page)
    expect(next, label).not.toBe(last)
    last = next
  }
  await page.getByRole('button', { name: 'Баруун тийш эргүүлэх' }).click()
  await changed('эргүүлэх')
  await page.getByRole('button', { name: 'Ойртуулах' }).click()
  await changed('ойртуулах')
  await page.getByRole('button', { name: 'Тайз руу төвлөрүүлэх' }).click()
  await changed('төвлөрүүлэх')
  await page.locator('.scene').focus()
  await page.keyboard.press('ArrowLeft')
  await changed('гар')
  const box = (await page.locator('.scene').boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2, { steps: 4 })
  await page.mouse.up()
  await changed('чирэх')
  await page.getByRole('button', { name: '3D тойм' }).click()
  await changed('тойм')
  await page.getByRole('button', { name: 'Бусад үзэгчийг харуулах' }).click()
  await changed('үзэгч нуух')
})

test('3D тойм дээр дарж суудал сонгоно', async ({ page }) => {
  await page.goto('/halls/banquet?seat=T-12-1')
  await sceneReady(page)
  await page.getByRole('button', { name: '3D тойм' }).click()
  await sceneImage(page)
  const before = await page.getByTestId('selected-seat').textContent()
  const box = (await page.locator('.scene').boundingBox())!
  // Танхимын дундуур тор үүсгэн дарж, суудал онох хүртэл оролдоно.
  for (let i = 0; i < 60; i++) {
    const x = box.x + box.width * (0.3 + 0.05 * (i % 10))
    const y = box.y + box.height * (0.4 + 0.05 * Math.floor(i / 10))
    await page.mouse.click(x, y)
    if ((await page.getByTestId('selected-seat').textContent()) !== before) return
  }
  throw new Error('3D тойм дээр суудал сонгогдсонгүй')
})

test('2D зураглал: дарах, гараар шилжих, шүүх, томруулах', async ({ page, viewport }) => {
  await page.goto('/halls/arena')
  if (isPhone(viewport?.width)) await page.getByRole('button', { name: '2D зураг' }).click()
  const map = page.locator('.seat-map canvas')
  await expect(map).toBeVisible()
  const seat = page.getByTestId('selected-seat')
  const before = await seat.textContent()
  const box = (await map.boundingBox())!
  // Зүүн талын доод давхрын сектор (эллипс аяганы баруун/зүүн тэнхлэг).
  for (const part of [0.14, 0.2, 0.26, 0.32, 0.36]) {
    await map.click({ position: { x: box.width * part, y: box.height / 2 } })
    if ((await seat.textContent()) !== before) break
  }
  await expect(seat).not.toHaveText(before!)
  const clicked = await seat.textContent()
  await map.focus()
  await page.keyboard.press('ArrowDown')
  await expect(seat).not.toHaveText(clicked!)
  await page.getByRole('group', { name: 'Суудлын ангиллаар шүүх' }).getByRole('button', { name: 'Хүртээмжтэй' }).click()
  await page.keyboard.press('Tab')
  await map.focus()
  await page.keyboard.press('ArrowDown')
  await expect(page.getByText('Хүртээмжтэй суудал')).toBeVisible()
  await page.getByRole('button', { name: 'Зураглалыг томруулах' }).click()
  if (isPhone(viewport?.width)) {
    await page.getByRole('button', { name: 'Энэ суудлаас харах' }).click()
    await sceneReady(page)
    await expect(page.locator('.scene canvas')).toBeVisible()
  }
})

test('бүтэн дэлгэц нээгдэж, хаагдана', async ({ page }) => {
  await page.goto('/halls/theatre')
  await sceneReady(page)
  await page.getByRole('button', { name: 'Бүтэн дэлгэцээр харах' }).click()
  await expect(page.locator('.stage-panel')).toHaveClass(/is-fullscreen/)
  const size = await page.locator('.stage-panel').evaluate((el) => [el.clientWidth, innerWidth])
  expect(size[0]).toBe(size[1])
  await page.getByRole('button', { name: 'Бүтэн дэлгэцээс гарах' }).click()
  await expect(page.locator('.stage-panel')).not.toHaveClass(/is-fullscreen/)
})

test('газрын зураг: бүлэглэл, шүүлт, popup, дэлгэрэнгүй', async ({ page }) => {
  await page.goto('/map')
  // Нарийн дэлгэцэд Ховд хөрш аймагтайгаа нэг бүлэгт байж болох тул газрууд салтал ойртуулна.
  for (let i = 0; i < 4 && !(await page.getByRole('button', { name: 'Ховд парк' }).count()); i++) {
    await page.getByRole('button', { name: /Ховд.*: \d+ газар$/ }).click()
    await page.waitForTimeout(600)
  }
  await page.getByRole('button', { name: 'Ховд парк' }).click()
  await page.locator('.leaflet-popup').getByRole('link', { name: 'Дэлгэрэнгүй үзэх' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ховд парк')
  await page.getByRole('link', { name: /зураг дээр харах/ }).click()
  await expect(page.locator('.leaflet-popup')).toContainText('Ховд парк')
  await page.getByLabel('Ангилал').selectOption('cinema')
  await expect(page.locator('.leaflet-popup')).toHaveCount(0)
  await expect(page.locator('.leaflet-control-attribution')).toContainText('OpenStreetMap')
})

test('хадгалсан газар дахин ачаалсны дараа үлдэж, MVP 0.1-ээс шилжинэ', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('venuex-fav', '[1]'))
  await page.goto('/favorites')
  await expect(page.getByRole('link', { name: 'AIC Steppe Arena' })).toBeVisible()
  await page.goto('/venues/asa-arena')
  await page.getByRole('button', { name: 'Хадгалах' }).click()
  await page.goto('/favorites')
  await expect(page.locator('.venue-card')).toHaveCount(2)
})

test('бараан горим солигдож, хадгалагдана', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Бараан горимд шилжих' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('button', { name: 'Цайвар горимд шилжих' })).toBeVisible()
})

test('тасалбарын холбоос албан ёсны сайт руу, аюулгүй нээгдэнэ', async ({ page }) => {
  await page.goto('/venues/aic-steppe-arena')
  const link = page.getByRole('link', { name: 'AIC Steppe Arena дээр шалгах' })
  await expect(link).toHaveAttribute('href', /^https:\/\/www\.steppearena\.mn\//)
  for (const a of await page.locator('a[target="_blank"]').all()) await expect(a).toHaveAttribute('rel', /noopener/)
})

test('нүүр хуудасны нэгдсэн хайлт ангилал, аймагтай хамт ажиллана', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('searchbox').fill('музей')
  await page.getByLabel('Байршил').selectOption('Өмнөговь')
  await page.getByRole('button', { name: 'Хайх' }).click()
  await expect(page).toHaveURL((url) => url.pathname === '/venues' && url.searchParams.get('region') === 'Өмнөговь' && url.searchParams.get('q') === 'музей')
  await expect(page.getByRole('status')).toHaveText(/^[1-9]\d* газар олдлоо$/)
})

test('туршилтын арена: тайзны 5 тохиргоо, танхим хооронд хуудас сэргээлгүй шилжих', async ({ page }) => {
  await page.goto('/venues/ug-arena/seats')
  await sceneReady(page)
  await expect(page.getByText(/бодит суудлын байрлал биш/)).toBeVisible()
  const config = page.getByLabel('Тайзны байрлал')
  expect(await config.locator('option').count()).toBe(5)
  const seen = new Set<string>([await sceneImage(page)])
  for (const value of ['centre-stage', 'side-stage']) {
    await config.selectOption(value)
    seen.add(await sceneImage(page))
  }
  expect(seen.size).toBe(3)
  // Хуудас дахин ачаалалгүй өөр танхим нээх: өмнөх Worker хаагдаж, шинэ загвар гарна.
  await page.evaluate(() => { (window as unknown as { kept: boolean }).kept = true })
  await page.locator('.logo').click()
  await page.getByRole('link', { name: 'Дугуй арена' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Дугуй арена')
  await sceneReady(page)
  expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBe(true)
  expect(page.workers().length).toBeLessThanOrEqual(1)
})

test('суудлын зөвлөмж → 3D харагдац', async ({ page }) => {
  await page.goto('/halls/rtsnk')
  await sceneReady(page)
  await page.getByRole('button', { name: 'Гарцад ойр' }).click()
  await page.getByRole('button', { name: 'Суудал олох' }).click()
  const first = page.getByTestId('recommendations').getByRole('button').first()
  const name = (await first.locator('strong').textContent())!
  await first.click()
  await expect(page.getByTestId('selected-seat')).toHaveText(name)
  await expect(page.getByTestId('exit')).toHaveText(/^\d+\.\d м$/)
  await expect(page.locator('.scene canvas')).toBeInViewport()
})

test('360: татах, эргүүлэх, цэгээр шилжих, GLB загвар', async ({ page }) => {
  await page.goto('/panorama')
  await sceneReady(page)
  await expect(page.locator('.media-stage .watermark')).toHaveText('DEMO')
  await expect(page.locator('.hotspot', { hasText: 'Тайз' })).toBeVisible()
  const first = await sceneImage(page)
  await page.locator('.scene').focus()
  for (let i = 0; i < 25; i++) await page.keyboard.press('ArrowRight')
  expect(await sceneImage(page)).not.toBe(first)
  await page.getByRole('button', { name: 'Шилжих: тагт' }).click()
  await expect(page).toHaveURL(/view=theatre-balcony/)
  await sceneReady(page)
  await page.getByRole('button', { name: 'GLB загвар' }).click()
  await sceneReady(page)
  const model = await sceneImage(page)
  await page.getByRole('button', { name: 'тагт', exact: true }).click()
  expect(await sceneImage(page)).not.toBe(model)
})

test('арга хэмжээ: DEMO хуанли, газрын зураг, календараас танхим руу', async ({ page }) => {
  await page.goto('/events')
  await expect(page.getByText('Үндэсний их баяр наадам')).toBeVisible()
  await page.getByRole('button', { name: 'DEMO жишээ' }).click()
  await expect(page.getByText('Үндэсний их баяр наадам')).toHaveCount(0)
  await page.getByRole('button', { name: 'Хуанли' }).click()
  const title = page.getByRole('heading', { level: 2, name: /оны \d+-р сар/ })
  const before = await title.textContent()
  await page.getByRole('button', { name: 'Дараагийн сар' }).click()
  await expect(title).not.toHaveText(before!)
})

test.describe('3D-гүй хөтөч', () => {
  test('Worker дотор WebGL ажиллахгүй бол үндсэн урсгал, тэр нь ч болохгүй бол 2D', async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop-chromium', 'Нөхцөлийг хиймлээр үүсгэдэг тул нэг хөтөч хангалттай')
    await page.addInitScript(() => Object.defineProperty(window, 'Worker', { value: undefined }))
    await page.goto('/halls/cinema')
    await sceneReady(page)
    expect(page.workers()).toHaveLength(0)

    const other = await page.context().newPage()
    await other.addInitScript(() => {
      Object.defineProperty(window, 'Worker', { value: undefined })
      HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
        apply: (target, self, args) => (String(args[0]).startsWith('webgl') ? null : Reflect.apply(target, self, args)),
      })
    })
    await other.goto('/halls/cinema')
    await expect(other.getByText('3D харагдац нээгдсэнгүй')).toBeVisible({ timeout: 20_000 })
    await expect(other.getByTestId('visibility')).toHaveText(/%$/)
  })
})
