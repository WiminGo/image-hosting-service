import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export interface Image {
  id: string
  albumId: string
  title: string
  src: string
  createdAt: string
  uploadedBy?: string
  uploadedById?: string
  canDelete?: boolean
  isFavorite?: boolean
}

interface AlbumRecord {
  id: string
  title: string
  createdAt: string
  ownerId?: string
  isShared: boolean
}

export interface Album {
  id: string
  title: string
  createdAt: string
  isShared: boolean
  canDelete: boolean
  coverUrl: string
  images: Image[]
}

export interface User {
  id: string
  email: string
  username: string
  salt: string
  passwordHash: string
}

interface Session {
  tokenHash: string
  userId: string
  expiresAt: number
}

interface Favorite {
  userId: string
  imageId: string
}

interface Db {
  albums: AlbumRecord[]
  images: Image[]
  users: User[]
  sessions: Session[]
  favorites: Favorite[]
}

const backfillCreatedAt = (value: string | undefined, index: number) => {
  if (!value) {
    return new Date(index + 1).toISOString()
  }

  const timestamp = Date.parse(value)

  return Number.isFinite(timestamp) && timestamp !== 0
    ? value
    : new Date(index + 1).toISOString()
}

export const createStore = (dbFile: string) => {
  const read = (): Db => {
    if (!existsSync(dbFile)) {
      return { albums: [], images: [], users: [], sessions: [], favorites: [] }
    }

    const saved = JSON.parse(readFileSync(dbFile, 'utf8')) as Partial<Db>

    const users = (saved.users ?? []).map((user) => ({
      ...user,
      username: user.username || user.email,
    }))
    const images = (saved.images ?? []).map((image, index) => {
      const uploaders = users.filter((user) => user.username === image.uploadedBy)

      return {
        ...image,
        createdAt: backfillCreatedAt(image.createdAt, index),
        uploadedById: image.uploadedById ?? (uploaders.length === 1 ? uploaders[0].id : undefined),
      }
    })
    const albums = (saved.albums ?? []).map((album, index) => ({
      ...album,
      createdAt: backfillCreatedAt(album.createdAt, index),
      isShared: album.isShared ?? true,
    }))

    return {
      albums,
      images,
      users,
      sessions: saved.sessions ?? [],
      favorites: saved.favorites ?? [],
    }
  }
  const write = (db: Db) => {
    mkdirSync(path.dirname(dbFile), { recursive: true })
    writeFileSync(dbFile, JSON.stringify(db, null, 2))
  }

  return {
    getAlbums(userId: string): Album[] {
      const db = read()

      return db.albums
        .filter((album) => album.isShared || album.ownerId === userId)
        .map((album) => {
          const images = db.images
            .filter((image) => image.albumId === album.id)
            .map((image) => {
              const { uploadedById, ...publicImage } = image

              return {
                ...publicImage,
                canDelete: uploadedById === userId || album.ownerId === userId,
                isFavorite: db.favorites.some((favorite) =>
                  favorite.userId === userId && favorite.imageId === image.id
                ),
              }
            })

          const { ownerId, ...publicAlbum } = album

          return {
            ...publicAlbum,
            canDelete: ownerId === userId,
            coverUrl: images[0]?.src ?? '',
            images,
          }
        })
    },
    addAlbum(title: string, ownerId: string, isShared: boolean): Album {
      const db = read()
      const album = { id: randomUUID(), title, createdAt: new Date().toISOString(), ownerId, isShared }

      db.albums.push(album)
      write(db)

      return {
        id: album.id,
        title,
        createdAt: album.createdAt,
        isShared,
        canDelete: true,
        coverUrl: '',
        images: [],
      }
    },
    canAddImage(albumId: string, userId: string): boolean {
      const album = read().albums.find((item) => item.id === albumId)

      return Boolean(album && (album.isShared || album.ownerId === userId))
    },
    canViewUpload(filename: string, userId: string): boolean {
      const db = read()
      const image = db.images.find((item) => path.basename(item.src) === filename)
      const album = image && db.albums.find((item) => item.id === image.albumId)

      return Boolean(image && album && (album.isShared || album.ownerId === userId))
    },
    removeAlbum(id: string, userId: string):
      | { status: 'removed', images: Image[] }
      | { status: 'forbidden' }
      | { status: 'not-found' } {
      const db = read()
      const index = db.albums.findIndex((album) => album.id === id)

      if (index === -1) {
        return { status: 'not-found' }
      }

      if (db.albums[index].ownerId !== userId) {
        return { status: 'forbidden' }
      }

      const images = db.images.filter((image) => image.albumId === id)
      const imageIds = new Set(images.map((image) => image.id))

      db.albums.splice(index, 1)
      db.images = db.images.filter((image) => image.albumId !== id)
      db.favorites = db.favorites.filter((favorite) => !imageIds.has(favorite.imageId))
      write(db)

      return { status: 'removed', images }
    },
    addImage(data: Omit<Image, 'id' | 'createdAt' | 'canDelete' | 'isFavorite'>): Image {
      const db = read()
      const image = { id: randomUUID(), ...data, createdAt: new Date().toISOString() }

      db.images.push(image)
      write(db)

      return { ...image, canDelete: true }
    },
    setImageFavorite(imageId: string, userId: string, isFavorite: boolean):
      | { status: 'updated', isFavorite: boolean }
      | { status: 'forbidden' }
      | { status: 'not-found' } {
      const db = read()
      const image = db.images.find((item) => item.id === imageId)

      if (!image) {
        return { status: 'not-found' }
      }

      const album = db.albums.find((item) => item.id === image.albumId)

      if (!album || (!album.isShared && album.ownerId !== userId)) {
        return { status: 'forbidden' }
      }

      const alreadyFavorite = db.favorites.some((favorite) =>
        favorite.userId === userId && favorite.imageId === imageId
      )

      if (alreadyFavorite === isFavorite) {
        return { status: 'updated', isFavorite }
      }

      if (isFavorite) {
        db.favorites.push({ userId, imageId })
      } else {
        db.favorites = db.favorites.filter((favorite) =>
          favorite.userId !== userId || favorite.imageId !== imageId
        )
      }

      write(db)

      return { status: 'updated', isFavorite }
    },
    removeImage(id: string, userId: string):
      | { status: 'removed', image: Image }
      | { status: 'forbidden' }
      | { status: 'not-found' } {
      const db = read()
      const index = db.images.findIndex((image) => image.id === id)

      if (index === -1) {
        return { status: 'not-found' }
      }

      const image = db.images[index]
      const album = db.albums.find((item) => item.id === image.albumId)

      if (image.uploadedById !== userId && album?.ownerId !== userId) {
        return { status: 'forbidden' }
      }

      db.images.splice(index, 1)
      db.favorites = db.favorites.filter((favorite) => favorite.imageId !== id)

      write(db)

      return { status: 'removed', image }
    },
    findUserByEmail(email: string): User | undefined {
      return read().users.find((user) => user.email === email)
    },
    addUser(data: Omit<User, 'id'>): User | undefined {
      const db = read()

      if (db.users.some((user) => user.email === data.email)) {
        return undefined
      }

      const user = { id: randomUUID(), ...data }

      db.users.push(user)
      write(db)

      return user
    },
    addSession(session: Session): void {
      const db = read()

      db.sessions = db.sessions.filter((item) => item.expiresAt > Date.now())
      db.sessions.push(session)
      write(db)
    },
    findUserBySession(tokenHash: string): User | undefined {
      const db = read()
      const session = db.sessions.find((item) => item.tokenHash === tokenHash)

      if (!session) {
        return undefined
      }

      if (session.expiresAt <= Date.now()) {
        db.sessions = db.sessions.filter((item) => item.tokenHash !== tokenHash)
        write(db)

        return undefined
      }

      return db.users.find((user) => user.id === session.userId)
    },
    removeSession(tokenHash: string): void {
      const db = read()

      db.sessions = db.sessions.filter((item) => item.tokenHash !== tokenHash)
      write(db)
    },
  }
}
