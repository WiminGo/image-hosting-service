/// <reference types="jest" />
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

import App from './App'
import { AuthProvider } from './context/AuthProvider'

const reply = (body: unknown, status = 200) => Promise.resolve({
  ok: status < 400,
  status,
  json: () => Promise.resolve(body)
})

const fetchMock = jest.fn()

const renderApp = (path = '/') => render(
  <MemoryRouter initialEntries={[path]}>
    <AuthProvider>
      <App />
    </AuthProvider>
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
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com' }))
      .mockReturnValueOnce(reply([]))
      .mockReturnValueOnce(reply({ id: 'a1', title: 'Поход', coverUrl: '', images: [] }, 201))
      .mockReturnValueOnce(reply({ error: 'Файл слишком большой' }, 400))
      .mockReturnValueOnce(reply({ id: 'i1', albumId: 'a1', title: 'Пик', src: '/uploads/1.png' }, 201))

    const { container } = renderApp()

    await screen.findByText('Личных альбомов пока нет.')
    click('+ Создать альбом')
    fireEvent.click(screen.getByLabelText(/Общий альбом/))
    click('Создать')
    expect(screen.getByRole('alert')).toHaveTextContent('Введите название')
    type(/Путешествие/, 'Поход')
    click('Создать')
    await screen.findByText('Поход')
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/albums', expect.objectContaining({
      body: JSON.stringify({ title: 'Поход', isShared: true }),
    }))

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
    fetchMock
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com' }))
      .mockReturnValueOnce(reply(null, 500))
      .mockReturnValueOnce(reply([]))
    renderApp()
    await screen.findByRole('alert')
    click('Повторить')
    expect(await screen.findByText('Личных альбомов пока нет.')).toBeInTheDocument()
  })

  it('shows all images and their album and uploader on the home page', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com', username: 'Kai' }))
      .mockReturnValueOnce(reply([{
        id: 'a1',
        title: 'Поход',
        coverUrl: '/uploads/1.png',
        isShared: true,
        images: [{
          id: 'i1',
          albumId: 'a1',
          title: 'Пик',
          src: '/uploads/1.png',
          uploadedBy: 'Другой пользователь',
        }],
      }]))

    renderApp()

    expect(await screen.findByText('Загрузил: Другой пользователь')).toBeInTheDocument()
    expect(screen.getByText('Поход', { selector: '.ui-image-card__album' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Общие альбомы' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Альбомы' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Все изображения' })).toBeInTheDocument()
  })

  it('separates personal and shared albums on the home page', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com', username: 'Kai' }))
      .mockReturnValueOnce(reply([
        { id: 'private', title: 'Личный альбом', isShared: false, coverUrl: '', images: [] },
        { id: 'shared', title: 'Общий альбом', isShared: true, coverUrl: '', images: [] },
      ]))

    renderApp()

    expect(await screen.findByRole('heading', { name: 'Мои альбомы' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Личный альбом/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Общие альбомы' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Общий альбом/ })).toBeInTheDocument()
  })

  it('searches albums and images by title or uploader and sorts them', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com', username: 'Kai' }))
      .mockReturnValueOnce(reply([
        {
          id: 'a1',
          title: 'Ягоды',
          isShared: false,
          canDelete: true,
          createdAt: '2026-01-02T00:00:00.000Z',
          coverUrl: '',
          images: [{
            id: 'i1',
            albumId: 'a1',
            title: 'Zebra',
            src: '/uploads/1.png',
            createdAt: '2026-01-02T00:00:00.000Z',
            uploadedBy: 'Ирина',
            isFavorite: false,
          }],
        },
        {
          id: 'a2',
          title: 'Море',
          isShared: false,
          canDelete: true,
          createdAt: '2026-01-01T00:00:00.000Z',
          coverUrl: '',
          images: [{
            id: 'i2',
            albumId: 'a2',
            title: 'Alpha',
            src: '/uploads/2.png',
            createdAt: '2026-01-01T00:00:00.000Z',
            uploadedBy: 'Олег',
            isFavorite: false,
          }],
        },
        {
          id: 'a3',
          title: 'Общее',
          isShared: true,
          canDelete: false,
          createdAt: '2026-01-03T00:00:00.000Z',
          coverUrl: '',
          images: [],
        },
      ]))

    const { container } = renderApp()

    expect(await screen.findByRole('heading', { name: 'Ягоды', level: 3 })).toBeInTheDocument()
    const imageTitles = () =>
      Array.from(container.querySelectorAll('.images-grid .ui-image-card__title'))
        .map((item) => item.textContent)

    expect(imageTitles()).toEqual(['Zebra', 'Alpha'])
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'oldest' } })
    expect(imageTitles()).toEqual(['Alpha', 'Zebra'])
    fireEvent.change(screen.getByPlaceholderText('Название альбома, фото или автор'), {
      target: { value: 'море' },
    })
    expect(screen.getByRole('heading', { name: 'Море', level: 3 })).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Название альбома, фото или автор'), {
      target: { value: '' },
    })
    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'name' } })
    expect(imageTitles()).toEqual(['Alpha', 'Zebra'])
    expect(Array.from(container.querySelectorAll('.albums-grid')[0].querySelectorAll('.ui-album-card__title'))
      .map((item) => item.textContent)).toEqual(['Море', 'Ягоды'])

    fireEvent.change(screen.getByPlaceholderText('Название альбома, фото или автор'), {
      target: { value: 'ирина' },
    })

    expect(screen.getByRole('button', { name: /Zebra/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Alpha/ })).not.toBeInTheDocument()
  })

  it('toggles per-user favorites and opens the favorites page', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com', username: 'Kai' }))
      .mockReturnValueOnce(reply([{
        id: 'a1',
        title: 'Общий',
        isShared: true,
        canDelete: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        coverUrl: '',
        images: [{
          id: 'i1',
          albumId: 'a1',
          title: 'Фото',
          src: '/uploads/1.png',
          createdAt: '2026-01-01T00:00:00.000Z',
          uploadedBy: 'Аня',
          isFavorite: false,
        }],
      }]))
      .mockReturnValueOnce(reply({ isFavorite: true }))
      .mockReturnValueOnce(reply({ isFavorite: false }))

    renderApp()
    await screen.findByRole('button', { name: 'В избранное' })
    click('В избранное')

    expect(await screen.findByRole('button', { name: 'Убрать из избранного' })).toBeInTheDocument()
    click('Избранное', 'link')
    expect(await screen.findByRole('heading', { name: 'Избранное' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Фото/ })).toBeInTheDocument()
    click('Убрать из избранного')

    expect(await screen.findByText('В избранном пока нет изображений.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(3, '/api/images/i1/favorite', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ isFavorite: true }),
    }))
    expect(fetchMock).toHaveBeenNthCalledWith(4, '/api/images/i1/favorite', expect.objectContaining({
      method: 'PUT',
      body: JSON.stringify({ isFavorite: false }),
    }))
  })

  it('confirms album deletion and removes the album from the page', async () => {
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true)

    fetchMock
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com', username: 'Kai' }))
      .mockReturnValueOnce(reply([{
        id: 'a1',
        title: 'Мой альбом',
        isShared: false,
        canDelete: true,
        coverUrl: '',
        images: [],
      }]))
      .mockReturnValueOnce(reply({ id: 'a1' }))

    renderApp()
    await screen.findByRole('button', { name: 'Удалить альбом' })
    click('Удалить альбом')

    expect(confirm).toHaveBeenCalledWith('Удалить альбом «Мой альбом» и все изображения в нём?')
    expect(await screen.findByText('Личных альбомов пока нет.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/albums/a1', { method: 'DELETE' })
    confirm.mockRestore()
  })

  it('deletes an image from its album', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com' }))
      .mockReturnValueOnce(reply([{
        id: 'a1',
        title: 'Поход',
        coverUrl: '/uploads/1.png',
        isShared: false,
        images: [{ id: 'i1', albumId: 'a1', title: 'Пик', src: '/uploads/1.png', canDelete: true }],
      }]))
      .mockReturnValueOnce(reply({ id: 'i1', albumId: 'a1', title: 'Пик', src: '/uploads/1.png' }))

    renderApp('/album/a1')
    await screen.findByText('1 изображение в этом альбоме')
    click('Удалить')

    expect(await screen.findByText('В альбоме пока пусто. Добавьте первое изображение.')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/images/i1', { method: 'DELETE' })
  })

  it('navigates to the albums page from the header', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com', username: 'Kai' }))
      .mockReturnValueOnce(reply([{
        id: 'a1',
        title: 'Поход',
        coverUrl: '',
        images: [],
      }]))

    renderApp('/album/a1')
    expect(await screen.findByRole('heading', { name: 'Поход' })).toBeInTheDocument()
    click('Альбомы', 'link')

    expect(await screen.findByRole('heading', { name: 'Альбомы' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Все изображения' })).toBeInTheDocument()
  })

  it('shows the 404 page', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com' }))
      .mockReturnValueOnce(reply([]))
    renderApp('/nope')
    expect(await screen.findByText('Страница не найдена')).toBeInTheDocument()
  })

  it('allows an anonymous visitor to log in', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ error: 'Вход не выполнен' }, 401))
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com' }))
      .mockReturnValueOnce(reply([]))

    renderApp('/login')
    fireEvent.change(await screen.findByLabelText('Электронная почта'), {
      target: { value: 'user@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'password123' } })
    click('Войти')

    expect(await screen.findByText('user@example.com')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/auth/login', expect.objectContaining({
      method: 'POST',
      credentials: 'same-origin',
    }))
  })

  it('allows an anonymous visitor to register', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ error: 'Вход не выполнен' }, 401))
      .mockReturnValueOnce(reply({ id: 'u1', email: 'new@example.com', username: 'New User' }, 201))
      .mockReturnValueOnce(reply([]))

    renderApp('/register')
    fireEvent.change(await screen.findByLabelText('Имя пользователя'), {
      target: { value: 'New User' },
    })
    fireEvent.change(await screen.findByLabelText('Электронная почта'), {
      target: { value: 'new@example.com' },
    })
    fireEvent.change(screen.getByLabelText('Пароль'), { target: { value: 'password123' } })
    click('Зарегистрироваться')

    expect(await screen.findByText('New User')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenNthCalledWith(2, '/api/auth/register', expect.objectContaining({
      method: 'POST',
      credentials: 'same-origin',
      body: JSON.stringify({ username: 'New User', email: 'new@example.com', password: 'password123' }),
    }))
  })

  it('allows an authenticated user to log out', async () => {
    fetchMock
      .mockReturnValueOnce(reply({ id: 'u1', email: 'user@example.com' }))
      .mockReturnValueOnce(reply([]))
      .mockReturnValueOnce(reply(null, 204))

    renderApp()
    await screen.findByText('user@example.com')
    click('Выйти')

    expect(await screen.findByRole('heading', { name: 'Вход' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/auth/logout', {
      method: 'POST',
      credentials: 'same-origin',
    })
  })
})
