import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export interface Image {
  id: string
  albumId: string
  title: string
  src: string
}

export interface Album {
  id: string
  title: string
  coverUrl: string
  images: Image[]
}

interface Db {
  albums: { id: string, title: string }[]
  images: Image[]
}

export const createStore = (dbFile: string) => {
  const read = (): Db => existsSync(dbFile)
    ? JSON.parse(readFileSync(dbFile, 'utf8')) as Db
    : { albums: [], images: [] }
  const write = (db: Db) => {
    mkdirSync(path.dirname(dbFile), { recursive: true })
    writeFileSync(dbFile, JSON.stringify(db, null, 2))
  }

  return {
    getAlbums(): Album[] {
      const db = read()

      return db.albums.map((album) => {
        const images = db.images.filter((image) => image.albumId === album.id)

        return { ...album, coverUrl: images[0]?.src ?? '', images }
      })
    },
    addAlbum(title: string): Album {
      const db = read()
      const album = { id: randomUUID(), title }

      db.albums.push(album)
      write(db)

      return { ...album, coverUrl: '', images: [] }
    },
    hasAlbum(id: string): boolean {
      return read().albums.some((album) => album.id === id)
    },
    addImage(data: Omit<Image, 'id'>): Image {
      const db = read()
      const image = { id: randomUUID(), ...data }

      db.images.push(image)
      write(db)

      return image
    },
    removeImage(id: string): Image | undefined {
      const db = read()
      const index = db.images.findIndex((image) => image.id === id)

      if (index === -1) {
        return undefined
      }

      const [image] = db.images.splice(index, 1)

      write(db)

      return image
    },
  }
}
