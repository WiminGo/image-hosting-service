import { randomUUID } from 'node:crypto'
import { mkdirSync, unlinkSync } from 'node:fs'
import path from 'node:path'

import cors from 'cors'
import express, { NextFunction, Request, Response } from 'express'
import multer from 'multer'

import { createStore } from './store.js'

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
}

export interface AppOptions {
  dbFile: string
  uploadDir: string
}

const text = (value: unknown): string => typeof value === 'string' ? value.trim() : ''

export const createApp = ({ dbFile, uploadDir }: AppOptions) => {
  mkdirSync(uploadDir, { recursive: true })

  const app = express()
  const store = createStore(dbFile)
  const upload = multer({
    storage: multer.diskStorage({
      destination: uploadDir,
      filename: (_req, file, done) => done(null, randomUUID() + EXTENSIONS[file.mimetype]),
    }),
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, done) => {
      if (file.mimetype in EXTENSIONS) {
        done(null, true)
      } else {
        done(new Error('Допустимы только JPEG, PNG, GIF и WebP'))
      }
    },
  })

  app.use(cors())
  app.use(express.json())
  app.use('/uploads', express.static(uploadDir))

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' })
  })

  app.get('/api/albums', (_req: Request, res: Response) => {
    res.json(store.getAlbums())
  })

  app.post('/api/albums', (req: Request, res: Response) => {
    const title = text(req.body.title)

    if (!title) {
      res.status(400).json({ error: 'Укажите название альбома' })

      return
    }

    res.status(201).json(store.addAlbum(title))
  })

  app.post('/api/images', upload.single('image'), (req: Request, res: Response) => {
    const title = text(req.body.title)
    const albumId = text(req.body.albumId)

    if (!req.file || !title || !store.hasAlbum(albumId)) {
      if (req.file) {
        unlinkSync(req.file.path)
      }

      res.status(400).json({ error: 'Нужны файл, название и существующий альбом' })

      return
    }

    res.status(201).json(store.addImage({ albumId, title, src: `/uploads/${req.file.filename}` }))
  })

  app.delete('/api/images/:id', (req: Request, res: Response) => {
    const image = store.removeImage(req.params.id)

    if (!image) {
      res.status(404).json({ error: 'Изображение не найдено' })

      return
    }

    unlinkSync(path.join(uploadDir, path.basename(image.src)))
    res.json(image)
  })

  // Express распознаёт обработчик ошибок по четырём аргументам
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((error: Error, _req: Request, res: Response, _next: NextFunction) => {
    res.status(400).json({ error: error.message })
  })

  return app
}
