import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { createApp } from './app'

import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'

describe('API', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'image-host-'))
  const uploadDir = path.join(dir, 'uploads')
  let server: Server
  let url: string
  let cookie: string
  let currentEmail = ''
  let userNumber = 0

  beforeAll((done) => {
    server = createApp({ dbFile: path.join(dir, 'db.json'), uploadDir }).listen(0, () => {
      url = `http://localhost:${(server.address() as AddressInfo).port}/api`
      done()
    })
  })

  beforeEach(async () => {
    currentEmail = `user${++userNumber}@example.com`
    const response = await fetch(`${url}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: `User ${userNumber}`, email: currentEmail, password: 'secure-pass-123' }),
    })
    const setCookie = response.headers.get('set-cookie')

    expect(response.status).toBe(201)
    expect(setCookie).toContain('HttpOnly')
    cookie = setCookie?.split(';', 1)[0] ?? ''
  })

  afterAll((done) => {
    rmSync(dir, { recursive: true, force: true })
    server.close(done)
  })

  const postAlbum = (title: string, isShared = false, session = cookie) => fetch(`${url}/albums`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: session },
    body: JSON.stringify({ title, isShared }),
  })

  const postImage = (albumId: string, type: string, session = cookie) => {
    const form = new FormData()

    form.append('albumId', albumId)
    form.append('title', 'Фото')
    form.append('image', new Blob(['data'], { type }), 'photo')

    return fetch(`${url}/images`, { method: 'POST', headers: { Cookie: session }, body: form })
  }

  const deleteAlbum = (id: string, session = cookie) => fetch(`${url}/albums/${id}`, {
    method: 'DELETE',
    headers: { Cookie: session },
  })

  const setFavorite = (id: string, isFavorite: boolean, session = cookie) => fetch(`${url}/images/${id}/favorite`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Cookie: session },
    body: JSON.stringify({ isFavorite }),
  })

  it('requires a session and supports login and logout', async () => {
    expect((await fetch(`${url}/albums`)).status).toBe(401)
    expect((await fetch(`${url}/auth/me`, { headers: { Cookie: cookie } })).status).toBe(200)

    const invalidLogin = await fetch(`${url}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: currentEmail, password: 'wrong-password' }),
    })

    expect(invalidLogin.status).toBe(401)

    const validLogin = await fetch(`${url}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: currentEmail, password: 'secure-pass-123' }),
    })
    const loginCookie = validLogin.headers.get('set-cookie')?.split(';', 1)[0] ?? ''

    expect(validLogin.status).toBe(200)
    expect((await fetch(`${url}/auth/me`, { headers: { Cookie: loginCookie } })).status).toBe(200)

    const logoutResponse = await fetch(`${url}/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    })

    expect(logoutResponse.status).toBe(204)
    expect((await fetch(`${url}/albums`, { headers: { Cookie: cookie } })).status).toBe(401)
  })

  it('validates registration and rejects duplicate email addresses', async () => {
    const invalid = await fetch(`${url}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Tester', email: 'not-an-email', password: 'short' }),
    })
    const shortPassword = await fetch(`${url}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Tester', email: 'short@example.com', password: 'short' }),
    })
    const missingUsername = await fetch(`${url}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'no-name@example.com', password: 'secure-pass-123' }),
    })
    const duplicate = await fetch(`${url}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'Duplicate User', email: currentEmail, password: 'another-password' }),
    })

    expect(invalid.status).toBe(400)
    expect(shortPassword.status).toBe(400)
    expect(missingUsername.status).toBe(400)
    expect(duplicate.status).toBe(409)
  })

  it('creates a personal album and stores an image in it', async () => {
    const album = await (await postAlbum('Горы')).json() as { id: string }

    const uploadResponse = await postImage(album.id, 'image/png')

    expect(uploadResponse.status).toBe(201)

    const image = await uploadResponse.json() as { id: string, uploadedBy: string }
    let albums = await (await fetch(`${url}/albums`, { headers: { Cookie: cookie } })).json() as { images: unknown[] }[]

    expect(albums[0].images).toHaveLength(1)
    expect(image.uploadedBy).toBe(`User ${userNumber}`)
    expect(readdirSync(uploadDir)).toHaveLength(1)
    expect((await fetch(`${url}/images/${image.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    })).status).toBe(200)
    albums = await (await fetch(`${url}/albums`, { headers: { Cookie: cookie } })).json() as { images: unknown[] }[]
    expect(albums[0].images).toHaveLength(0)
    expect(readdirSync(uploadDir)).toHaveLength(0)
    expect((await fetch(`${url}/images/${image.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    })).status).toBe(404)
  })

  it('backfills stable creation times so legacy albums can be sorted', async () => {
    const first = await (await postAlbum('Старый альбом')).json() as { id: string }
    const second = await (await postAlbum('Новый альбом')).json() as { id: string }
    const dbFile = path.join(dir, 'db.json')
    const db = JSON.parse(readFileSync(dbFile, 'utf8')) as {
      albums: { id: string, createdAt?: string }[]
    }

    db.albums.forEach((album) => {
      if (album.id === first.id) {
        album.createdAt = '1970-01-01T00:00:00.000Z'
      } else if (album.id === second.id) {
        delete album.createdAt
      }
    })
    writeFileSync(dbFile, JSON.stringify(db))

    const albums = await (await fetch(`${url}/albums`, { headers: { Cookie: cookie } }))
      .json() as { id: string, createdAt: string }[]
    const firstDate = Date.parse(albums.find((album) => album.id === first.id)!.createdAt)
    const secondDate = Date.parse(albums.find((album) => album.id === second.id)!.createdAt)

    expect(firstDate).not.toBe(0)
    expect(secondDate).toBeGreaterThan(firstDate)
  })

  it('shows personal and shared albums and restricts image deletion to authors and album owners', async () => {
    const privateAlbum = await (await postAlbum('Личный')).json() as { id: string }
    const sharedAlbum = await (await postAlbum('Общий', true)).json() as { id: string }
    const privateUpload = await postImage(privateAlbum.id, 'image/png')
    const privateImage = await privateUpload.json() as { id: string, src: string }
    const guestResponse = await fetch(`${url}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Guest',
        email: `guest${userNumber}@example.com`,
        password: 'secure-pass-123',
      }),
    })
    const guestCookie = guestResponse.headers.get('set-cookie')?.split(';', 1)[0] ?? ''
    const guestAlbums = await (await fetch(`${url}/albums`, {
      headers: { Cookie: guestCookie },
    })).json() as { id: string }[]

    expect(guestAlbums.map((album) => album.id)).toContain(sharedAlbum.id)
    expect(guestAlbums.map((album) => album.id)).not.toContain(privateAlbum.id)
    expect((await fetch(new URL(privateImage.src, url), {
      headers: { Cookie: guestCookie },
    })).status).toBe(404)
    expect((await fetch(new URL(privateImage.src, url), {
      headers: { Cookie: cookie },
    })).status).toBe(200)
    expect((await postImage(privateAlbum.id, 'image/png', guestCookie)).status).toBe(403)
    expect(readdirSync(uploadDir)).toHaveLength(1)

    const ownerUpload = await postImage(sharedAlbum.id, 'image/png')
    const ownerImage = await ownerUpload.json() as { id: string, src: string }

    expect(ownerUpload.status).toBe(201)
    expect((await fetch(new URL(ownerImage.src, url), {
      headers: { Cookie: guestCookie },
    })).status).toBe(200)
    expect((await fetch(`${url}/images/${ownerImage.id}`, {
      method: 'DELETE',
      headers: { Cookie: guestCookie },
    })).status).toBe(403)

    const guestUpload = await postImage(sharedAlbum.id, 'image/png', guestCookie)
    const guestImage = await guestUpload.json() as { id: string }

    expect(guestUpload.status).toBe(201)
    expect((await fetch(`${url}/images/${guestImage.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    })).status).toBe(200)

    const guestOwnUpload = await postImage(sharedAlbum.id, 'image/png', guestCookie)
    const guestOwnImage = await guestOwnUpload.json() as { id: string }

    expect(guestOwnUpload.status).toBe(201)
    expect((await fetch(`${url}/images/${guestOwnImage.id}`, {
      method: 'DELETE',
      headers: { Cookie: guestCookie },
    })).status).toBe(200)

    expect((await fetch(`${url}/images/${ownerImage.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    })).status).toBe(200)
    expect((await fetch(`${url}/images/${privateImage.id}`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    })).status).toBe(200)
    expect(readdirSync(uploadDir)).toHaveLength(0)
  })

  it('allows only the album owner to delete an album and removes its image files', async () => {
    const album = await (await postAlbum('Общий альбом', true)).json() as { id: string }
    const upload = await postImage(album.id, 'image/png')

    expect(upload.status).toBe(201)
    expect(readdirSync(uploadDir)).toHaveLength(1)

    const guestResponse = await fetch(`${url}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Album guest',
        email: `album-guest${userNumber}@example.com`,
        password: 'secure-pass-123',
      }),
    })
    const guestCookie = guestResponse.headers.get('set-cookie')?.split(';', 1)[0] ?? ''

    expect((await deleteAlbum(album.id, guestCookie)).status).toBe(403)
    expect(readdirSync(uploadDir)).toHaveLength(1)
    expect((await deleteAlbum(album.id)).status).toBe(200)
    expect(readdirSync(uploadDir)).toHaveLength(0)

    const albums = await (await fetch(`${url}/albums`, { headers: { Cookie: cookie } })).json() as { id: string }[]

    expect(albums.map((item) => item.id)).not.toContain(album.id)
    expect((await deleteAlbum(album.id)).status).toBe(404)
  })

  it('stores favorites per user and only for albums they can access', async () => {
    const sharedAlbum = await (await postAlbum('Избранное общее', true)).json() as { id: string }
    const privateAlbum = await (await postAlbum('Избранное личное')).json() as { id: string }
    const sharedUpload = await postImage(sharedAlbum.id, 'image/png')
    const privateUpload = await postImage(privateAlbum.id, 'image/png')
    const sharedImage = await sharedUpload.json() as { id: string }
    const privateImage = await privateUpload.json() as { id: string }
    const guestResponse = await fetch(`${url}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'Favorites guest',
        email: `favorites-guest${userNumber}@example.com`,
        password: 'secure-pass-123',
      }),
    })
    const guestCookie = guestResponse.headers.get('set-cookie')?.split(';', 1)[0] ?? ''

    expect((await setFavorite(sharedImage.id, true, guestCookie)).status).toBe(200)
    expect((await setFavorite(privateImage.id, true, guestCookie)).status).toBe(403)

    const guestAlbums = await (await fetch(`${url}/albums`, {
      headers: { Cookie: guestCookie },
    })).json() as { id: string, images: { id: string, isFavorite: boolean }[] }[]
    const ownerAlbums = await (await fetch(`${url}/albums`, {
      headers: { Cookie: cookie },
    })).json() as { id: string, images: { id: string, isFavorite: boolean }[] }[]

    expect(guestAlbums.find((album) => album.id === sharedAlbum.id)?.images[0].isFavorite).toBe(true)
    expect(ownerAlbums.find((album) => album.id === sharedAlbum.id)?.images[0].isFavorite).toBe(false)
    expect((await setFavorite(sharedImage.id, false, guestCookie)).status).toBe(200)

    const updatedGuestAlbums = await (await fetch(`${url}/albums`, {
      headers: { Cookie: guestCookie },
    })).json() as { id: string, images: { id: string, isFavorite: boolean }[] }[]

    expect(updatedGuestAlbums.find((album) => album.id === sharedAlbum.id)?.images[0].isFavorite).toBe(false)
    await fetch(`${url}/images/${sharedImage.id}`, { method: 'DELETE', headers: { Cookie: cookie } })
    await fetch(`${url}/images/${privateImage.id}`, { method: 'DELETE', headers: { Cookie: cookie } })
    expect(readdirSync(uploadDir)).toHaveLength(0)
  })

  it('rejects invalid data and leaves no extra files', async () => {
    expect((await postAlbum(' ')).status).toBe(400)
    expect((await postImage('missing', 'image/png')).status).toBe(403)
    expect((await postImage('missing', 'text/plain')).status).toBe(400)
    expect(readdirSync(uploadDir)).toHaveLength(0)
  })
})
