import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { routes } from '../../src/app/routes'

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return { router, user: userEvent.setup() }
}
const heading = (name: string | RegExp) => screen.findByRole('heading', { level: 1, name }, { timeout: 5000 })
const muteWebGLErrors = () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
}

it('нүүр хуудаснаас хайж, дэлгэрэнгүй рүү орно', async () => {
  const { router, user } = open('/')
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
  const { router, user } = open('/venues')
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
  const { router, user } = open('/venues/asa-arena')
  await heading('ASA Arena')
  await user.click(screen.getByRole('button', { name: 'Хадгалах' }))
  await router.navigate('/favorites')
  await heading('Хадгалсан газрууд')
  await user.click(screen.getByRole('button', { name: 'ASA Arena: хадгалах' }))
  expect(await screen.findByText('Хадгалсан газар алга')).toBeTruthy()
})

it('WebGL-гүй хөтөч дээр ч суудал сонгох, тооцоолох, харьцуулах ажиллана', async () => {
  muteWebGLErrors()
  const { router, user } = open('/halls/theatre?seat=B-1-1')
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
  open('/halls/arena?config=nope&seat=F1-1-1&compare=xx,F1-1-1')
  await heading('Спортын арена')
  await waitFor(() => expect(screen.getByTestId('selected-seat').textContent).not.toContain('Талбай'))
  expect(screen.queryByRole('region', { name: 'Суудал харьцуулах' })).toBeNull()
})

it.each(['/nope', '/venues/nope', '/venues/nope/seats', '/halls/constructor', '/venues/naash-ir/seats'])(
  '%s → хуудас олдсонгүй',
  async (path) => {
    open(path)
    await heading('Хуудас олдсонгүй')
  },
)
