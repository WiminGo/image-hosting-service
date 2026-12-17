/// <reference types="jest" />
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import App from './App'
import { AlbumsProvider } from './context/AlbumsProvider'

const reply = (body: unknown, status = 200) => Promise.resolve({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body)
})

const fetchMock = jest.fn()

const renderApp = (path = '/') => render(
  <MemoryRouter initialEntries={[path]}>
    <AlbumsProvider>
      <App />
    </AlbumsProvider>
  </MemoryRouter>
)

const click = (name: string, role = 'button') => fireEvent.click(screen.getByRole(role, { name }))

const type = (placeholder: RegExp, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } })

describe('App', () => {
  beforeEach(() => {
    fetchMock.mockReset()
    global.fetch = fetchMock as unknown as typeof fetch
  })

  it('runs the main scenario: album, upload, view', async () => {
    fetchMock
      .mockReturnValueOnce(reply([]))
      .mockReturnValueOnce(reply({ id: 'a1', title: 'Поход', coverUrl: '', images: [] }, 201))
      .mockReturnValueOnce(reply({ error: 'Файл слишком большой' }, 400))
      .mockReturnValueOnce(reply({ id: 'i1', albumId: 'a1', title: 'Пик', src: '/uploads/1.png' }, 201))

    const { container } = renderApp()

    await screen.findByText(/нет ни одного альбома/)
    click('+ Создать альбом')
    click('Создать')
    expect(screen.getByRole('alert')).toHaveTextContent('Введите название')
    type(/Путешествие/, 'Поход')
    click('Создать')
    await screen.findByText('Поход')

    fireEvent.click(screen.getByText('Поход'))
    click('Загрузить в этот альбом')
    expect(screen.getByRole('combobox')).toHaveValue('a1')
    click('Загрузить')
    expect(screen.getByRole('alert')).toHaveTextContent('Выберите файл')

    const file = new File(['data'], 'peak.png', { type: 'image/png' })

    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [file] } })
    type(/Закат/, 'Пик')
    click('Загрузить')
    await screen.findByText('Файл слишком большой')
    click('Загрузить')
    await screen.findByText('1 изображение в этом альбоме')

    fireEvent.click(screen.getByAltText('Пик'))
    expect(screen.getByRole('heading', { name: 'Пик' })).toBeInTheDocument()
    click('Назад к альбому')
    expect(screen.getByRole('heading', { name: 'Поход' })).toBeInTheDocument()
  })

  it('shows a load error and retries', async () => {
    fetchMock.mockReturnValueOnce(reply(null, 500)).mockReturnValueOnce(reply([]))
    renderApp()
    await screen.findByRole('alert')
    click('Повторить')
    expect(await screen.findByText(/нет ни одного альбома/)).toBeInTheDocument()
  })

  it('deletes an image from its album', async () => {
    fetchMock
      .mockReturnValueOnce(reply([{
        id: 'a1',
        title: 'Поход',
        coverUrl: '/uploads/1.png',
        images: [{ id: 'i1', albumId: 'a1', title: 'Пик', src: '/uploads/1.png' }],
      }]))
      .mockReturnValueOnce(reply({ id: 'i1', albumId: 'a1', title: 'Пик', src: '/uploads/1.png' }))

    renderApp('/album/a1')
    await screen.findByText('1 изображение в этом альбоме')
    click('Удалить')

    expect(await screen.findByText('В альбоме пока пусто. Добавьте первое изображение.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/images/i1', { method: 'DELETE' })
  })

  it('shows the 404 page', async () => {
    fetchMock.mockReturnValueOnce(reply([]))
    renderApp('/nope')
    expect(await screen.findByText('Страница не найдена')).toBeInTheDocument()
  })
})
