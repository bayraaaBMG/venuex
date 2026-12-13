import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { toSubmission } from '../../pipeline/cli'
import { routes } from '../../src/app/routes'

const readBlob = (blob: Blob) =>
  new Promise<string>((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.readAsText(blob)
  })

async function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  // Хуудас, танхимын загвар хоёул хойшлогдож ачаалагддаг тул act-ыг хүлээнэ.
  await act(async () => render(<RouterProvider router={router} />))
  return { router, user: userEvent.setup() }
}
const heading = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name }, { timeout: 5000 })
const muteWebGLErrors = () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
}

it('нүүр хуудаснаас хайж, дэлгэрэнгүй рүү орно', async () => {
  const { router, user } = await open('/')
  await heading('Суудлаа мэдэрч сонго')
  await user.type(screen.getByRole('searchbox'), 'steppe')
  await user.click(screen.getByRole('button', { name: 'Хайх' }))
  await heading('Үзвэр, үйлчилгээний газрууд')
  expect(router.state.location.search).toBe('?q=steppe')
  await user.click(screen.getByRole('link', { name: 'AIC Steppe Arena' }))
  await heading('AIC Steppe Arena')
  expect(screen.getByText(/^2.600 суудал$/)).toBeTruthy()
  expect(screen.getAllByText('Албан сайтаас').length).toBeGreaterThan(0)
})

it('шүүлтүүр URL-д хадгалагдаж, хоосон үр дүнд тайлбар гарна', async () => {
  const { router, user } = await open('/venues')
  await heading(/газрууд/)
  const param = (key: string) => new URLSearchParams(router.state.location.search).get(key)
  await user.selectOptions(screen.getByLabelText('Аймаг, нийслэл'), 'Улаанбаатар')
  await user.selectOptions(screen.getByLabelText('Дүүрэг'), 'Хан-Уул')
  expect(param('district')).toBe('Хан-Уул')
  await user.selectOptions(screen.getByLabelText('Аймаг, нийслэл'), 'Ховд')
  expect(param('district')).toBeNull()
  await user.type(screen.getByRole('searchbox'), 'zzzz')
  await user.click(await screen.findByRole('button', { name: 'Шүүлтүүр цэвэрлэх' }))
  expect(router.state.location.search).toBe('')
})

it('хадгалсан газар жагсаалтад гарч, хасагдана', async () => {
  const { router, user } = await open('/venues/asa-arena')
  await heading('ASA Arena')
  await user.click(screen.getByRole('button', { name: 'Хадгалах' }))
  await router.navigate('/favorites')
  await heading('Хадгалсан газрууд')
  await user.click(screen.getByRole('button', { name: 'ASA Arena: хадгалах' }))
  expect(await screen.findByText('Хадгалсан газар алга')).toBeTruthy()
})

it('WebGL-гүй хөтөч дээр ч суудал сонгох, тооцоолох, харьцуулах ажиллана', async () => {
  muteWebGLErrors()
  const { router, user } = await open('/halls/theatre?seat=B-1-1')
  expect(await screen.findByText('3D харагдац нээгдсэнгүй', {}, { timeout: 10_000 })).toBeTruthy()
  expect(screen.getByTestId('selected-seat').textContent).toBe('Партер, төв, 1-р эгнээ, 1-р суудал')
  const before = screen.getByTestId('distance').textContent
  await user.selectOptions(screen.getByLabelText('Сектор'), 'Тагт')
  expect(screen.getByTestId('distance').textContent).not.toBe(before)
  await user.click(screen.getByRole('button', { name: 'Харьцуулалтад нэмэх' }))
  const params = new URLSearchParams(router.state.location.search)
  expect(params.get('compare')).toBe(params.get('seat'))
  const region = screen.getByRole('region', { name: 'Суудал харьцуулах' })
  expect(within(region).getAllByRole('listitem')).toHaveLength(1)
}, 15_000)

it('URL-ийн буруу утгыг анхдагчаар солино', async () => {
  muteWebGLErrors()
  // F1 сектор «game» тохиргоонд хаалттай.
  await open('/halls/arena?config=nope&seat=F1-1-1&compare=xx,F1-1-1')
  await heading('Спортын арена')
  await waitFor(() => expect(screen.getByTestId('selected-seat').textContent).not.toContain('Талбай'))
  expect(screen.queryByRole('region', { name: 'Суудал харьцуулах' })).toBeNull()
})

it.each(['/nope', '/venues/nope', '/venues/nope/seats', '/halls/constructor', '/venues/naash-ir/seats'])(
  '%s → хуудас олдсонгүй',
  async (path) => {
    await open(path)
    await heading('Хуудас олдсонгүй')
  },
)

it('арга хэмжээ: бодит, DEMO хоёр холилдохгүй, хуанли ажиллана', async () => {
  const { router, user } = await open('/events')
  await heading('Үзвэр, арга хэмжээ')
  expect(screen.queryByText(/Жишээ концерт/)).toBeNull()
  await user.click(screen.getByRole('button', { name: 'DEMO жишээ' }))
  expect(await screen.findByText('Жишээ концерт')).toBeTruthy()
  expect(screen.queryByText('Үндэсний их баяр наадам')).toBeNull()
  expect(screen.getByText(/Энэ хэсгийн бүх арга хэмжээ зохиомол/)).toBeTruthy()
  await user.selectOptions(screen.getByLabelText('Хугацаа'), 'Өнөөдөр')
  expect(screen.getByText('1 арга хэмжээ')).toBeTruthy()
  await user.click(screen.getByRole('button', { name: 'Хуанли' }))
  expect(router.state.location.search).toContain('view=calendar')
  expect(screen.getByRole('heading', { level: 2, name: /оны \d+-р сар/ })).toBeTruthy()
})

it('бүртгэлийн маягт: алдааг талбарт нь заана, файл нь импортын шалгалтад тэнцэнэ, сүлжээгээр юу ч илгээхгүй', async () => {
  const request = vi.spyOn(globalThis, 'fetch')
  const files: Blob[] = []
  URL.createObjectURL = vi.fn((b: Blob) => { files.push(b); return 'blob:x' }) as typeof URL.createObjectURL
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  const { user } = await open('/register')
  await heading('Байгууллага бүртгүүлэх')
  const submit = screen.getByRole('button', { name: 'Хүсэлтийн файл татах' })
  await user.click(submit)
  expect(files).toHaveLength(0)
  expect(document.activeElement).toBe(screen.getByLabelText(/Байгууллагын нэр/))
  const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
  fill(/^Байгууллагын нэр/, 'Жишээ ХХК')
  fill(/Холбоо барих хүн/, 'Жишээ Хүн')
  fill(/Утас эсвэл имэйл/, 'info@example.mn')
  fill(/^Нэр/, 'Жишээ театр')
  await user.selectOptions(screen.getByLabelText(/Аймаг, нийслэл/), 'Дархан-Уул')
  await user.selectOptions(screen.getByLabelText(/Сум, дүүрэг/), 'Дархан')
  fill(/Нийт суудал/, '300')
  await user.click(screen.getByRole('checkbox'))
  await user.click(submit)
  expect(files).toHaveLength(1)
  const file = JSON.parse(await readBlob(files[0]))
  expect(file.status).toBe('draft')
  expect(file.venue).not.toHaveProperty('contact')
  expect(() => toSubmission(file.venue, 1)).not.toThrow()
  expect(screen.getByText(/Хаана ч илгээгдээгүй/)).toBeTruthy()
  expect(request).not.toHaveBeenCalled()
}, 20_000)

it('суудлын зөвлөмж хүссэн үед л гарч, сонгоход суудал солигдоно', async () => {
  muteWebGLErrors()
  Element.prototype.scrollIntoView = vi.fn()
  const { router, user } = await open('/halls/theatre?seat=A-1-1')
  await heading('Театр')
  expect(screen.queryByTestId('recommendations')).toBeNull()
  await user.click(screen.getByRole('button', { name: 'Суудал олох' }))
  const list = screen.getByTestId('recommendations')
  expect(within(list).getAllByText('DEMO оноо')).toHaveLength(3)
  await user.click(within(list).getAllByRole('button')[0])
  expect(router.state.location.search).not.toContain('seat=A-1-1')
  await user.selectOptions(screen.getByLabelText('Хэдүүлээ'), '4 зэрэгцээ')
  expect((await within(screen.getByTestId('recommendations')).findAllByText(/4 зэрэгцээ суудал/)).length).toBeGreaterThan(0)
}, 15_000)

it('360 хуудас WebGL-гүй үед 2D зураглал руу чиглүүлнэ', async () => {
  muteWebGLErrors()
  await open('/panorama')
  expect(await screen.findByText('Харагдац нээгдсэнгүй', {}, { timeout: 10_000 })).toBeTruthy()
  expect(screen.getByRole('link', { name: '2D, 3D суудлын зураглал үзэх' }).getAttribute('href')).toBe('/halls/theatre')
}, 15_000)
