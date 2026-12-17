import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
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

  beforeAll((done) => {
    server = createApp({ dbFile: path.join(dir, 'db.json'), uploadDir }).listen(0, () => {
      url = `http://localhost:${(server.address() as AddressInfo).port}/api`
      done()
    })
  })

  afterAll((done) => {
    rmSync(dir, { recursive: true, force: true })
    server.close(done)
  })

  const postAlbum = (title: string) => fetch(`${url}/albums`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  })

  const postImage = (albumId: string, type: string) => {
    const form = new FormData()

    form.append('albumId', albumId)
    form.append('title', 'Фото')
    form.append('image', new Blob(['data'], { type }), 'photo')

    return fetch(`${url}/images`, { method: 'POST', body: form })
  }

  it('creates an album and stores an image in it', async () => {
    const album = await (await postAlbum('Горы')).json() as { id: string }

    const uploadResponse = await postImage(album.id, 'image/png')

    expect(uploadResponse.status).toBe(201)

    const image = await uploadResponse.json() as { id: string }
    let albums = await (await fetch(`${url}/albums`)).json() as { images: unknown[] }[]

    expect(albums[0].images).toHaveLength(1)
    expect(readdirSync(uploadDir)).toHaveLength(1)
    expect((await fetch(`${url}/images/${image.id}`, { method: 'DELETE' })).status).toBe(200)
    albums = await (await fetch(`${url}/albums`)).json() as { images: unknown[] }[]
    expect(albums[0].images).toHaveLength(0)
    expect(readdirSync(uploadDir)).toHaveLength(0)
    expect((await fetch(`${url}/images/${image.id}`, { method: 'DELETE' })).status).toBe(404)
  })

  it('rejects invalid data and leaves no extra files', async () => {
    expect((await postAlbum(' ')).status).toBe(400)
    expect((await postImage('missing', 'image/png')).status).toBe(400)
    expect((await postImage('missing', 'text/plain')).status).toBe(400)
    expect(readdirSync(uploadDir)).toHaveLength(0)
  })
})
