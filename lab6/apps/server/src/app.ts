import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto'
import { mkdirSync, unlinkSync } from 'node:fs'
import path from 'node:path'

import cors from 'cors'
import express, { NextFunction, Request, RequestHandler, Response } from 'express'
import multer from 'multer'

import { createStore } from './store.js'

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
}

const SESSION_COOKIE = 'coursework_session'
const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000
const PASSWORD_MIN_LENGTH = 8
const PASSWORD_MAX_LENGTH = 128
const USERNAME_MAX_LENGTH = 40

export interface AppOptions {
  dbFile: string
  uploadDir: string
}

const text = (value: unknown): string => typeof value === 'string' ? value.trim() : ''

const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex')

const sessionCookie = (token: string, maxAge: number): string => [
  `${SESSION_COOKIE}=${token}`,
  'Path=/',
  'HttpOnly',
  'SameSite=Lax',
  `Max-Age=${maxAge}`,
  ...(process.env.NODE_ENV === 'production' ? ['Secure'] : []),
].join('; ')

export const createApp = ({ dbFile, uploadDir }: AppOptions) => {
  mkdirSync(uploadDir, { recursive: true })

  const app = express()
  const store = createStore(dbFile)
  const readUserForRequest = (req: Request) => {
    const token = req.headers.cookie
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
      ?.slice(SESSION_COOKIE.length + 1)

    return token ? store.findUserBySession(hashToken(token)) : undefined
  }
  const requireAuth: RequestHandler = (req, res, next) => {
    if (!readUserForRequest(req)) {
      res.status(401).json({ error: 'Для продолжения войдите в аккаунт' })

      return
    }

    next()
  }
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
  app.use('/uploads', requireAuth, (req: Request, res: Response, next: NextFunction) => {
    const user = readUserForRequest(req)

    if (!user || !store.canViewUpload(path.basename(req.path), user.id)) {
      res.status(404).end()

      return
    }

    next()
  }, express.static(uploadDir))

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' })
  })

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const username = text(req.body?.username)
    const email = text(req.body?.email).toLowerCase()
    const password = typeof req.body?.password === 'string' ? req.body.password : ''

    if (!username || username.length > USERNAME_MAX_LENGTH) {
      res.status(400).json({ error: 'Имя пользователя должно содержать от 1 до 40 символов' })

      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      res.status(400).json({ error: 'Укажите корректный адрес электронной почты' })

      return
    }

    if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
      res.status(400).json({ error: 'Пароль должен содержать от 8 до 128 символов' })

      return
    }

    const salt = randomBytes(16).toString('hex')
    const passwordHash = scryptSync(password, salt, 64).toString('hex')
    const user = store.addUser({ username, email, salt, passwordHash })

    if (!user) {
      res.status(409).json({ error: 'Аккаунт с таким адресом уже существует' })

      return
    }

    const token = randomBytes(32).toString('hex')

    store.addSession({
      tokenHash: hashToken(token),
      userId: user.id,
      expiresAt: Date.now() + SESSION_DURATION,
    })
    res.setHeader('Set-Cookie', sessionCookie(token, SESSION_DURATION / 1000))
    res.status(201).json({ id: user.id, email: user.email, username: user.username })
  })

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const email = text(req.body?.email).toLowerCase()
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    const user = store.findUserByEmail(email)

    if (!user || !password || password.length > PASSWORD_MAX_LENGTH) {
      res.status(401).json({ error: 'Неверный адрес электронной почты или пароль' })

      return
    }

    const passwordHash = scryptSync(password, user.salt, 64)
    const expectedHash = Buffer.from(user.passwordHash, 'hex')

    if (passwordHash.length !== expectedHash.length || !timingSafeEqual(passwordHash, expectedHash)) {
      res.status(401).json({ error: 'Неверный адрес электронной почты или пароль' })

      return
    }

    const token = randomBytes(32).toString('hex')

    store.addSession({
      tokenHash: hashToken(token),
      userId: user.id,
      expiresAt: Date.now() + SESSION_DURATION,
    })
    res.setHeader('Set-Cookie', sessionCookie(token, SESSION_DURATION / 1000))
    res.json({ id: user.id, email: user.email, username: user.username })
  })

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const user = readUserForRequest(req)

    if (!user) {
      res.status(401).json({ error: 'Вход не выполнен' })

      return
    }

    res.json({ id: user.id, email: user.email, username: user.username })
  })

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = req.headers.cookie
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
      ?.slice(SESSION_COOKIE.length + 1)

    if (token) {
      store.removeSession(hashToken(token))
    }

    res.setHeader('Set-Cookie', sessionCookie('', 0))
    res.status(204).end()
  })

  app.use('/api', requireAuth)

  app.get('/api/albums', (req: Request, res: Response) => {
    const user = readUserForRequest(req)

    if (!user) {
      res.status(401).json({ error: 'Для продолжения войдите в аккаунт' })

      return
    }

    res.json(store.getAlbums(user.id))
  })

  app.post('/api/albums', (req: Request, res: Response) => {
    const title = text(req.body.title)
    const user = readUserForRequest(req)

    if (!title) {
      res.status(400).json({ error: 'Укажите название альбома' })

      return
    }

    if (!user) {
      res.status(401).json({ error: 'Для продолжения войдите в аккаунт' })

      return
    }

    res.status(201).json(store.addAlbum(title, user.id, req.body.isShared === true))
  })

  app.delete('/api/albums/:id', (req: Request, res: Response) => {
    const user = readUserForRequest(req)

    if (!user) {
      res.status(401).json({ error: 'Для продолжения войдите в аккаунт' })

      return
    }

    const result = store.removeAlbum(req.params.id, user.id)

    if (result.status === 'not-found') {
      res.status(404).json({ error: 'Альбом не найден' })

      return
    }

    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Удалить альбом может только его владелец' })

      return
    }

    for (const image of result.images) {
      unlinkSync(path.join(uploadDir, path.basename(image.src)))
    }

    res.json({ id: req.params.id })
  })

  app.post('/api/images', upload.single('image'), (req: Request, res: Response) => {
    const title = text(req.body.title)
    const albumId = text(req.body.albumId)

    if (!req.file || !title) {
      if (req.file) {
        unlinkSync(req.file.path)
      }

      res.status(400).json({ error: 'Нужны файл и название изображения' })

      return
    }

    const user = readUserForRequest(req)

    if (!user) {
      unlinkSync(req.file.path)
      res.status(401).json({ error: 'Для продолжения войдите в аккаунт' })

      return
    }

    if (!store.canAddImage(albumId, user.id)) {
      unlinkSync(req.file.path)
      res.status(403).json({ error: 'Нет доступа к этому альбому для добавления изображений' })

      return
    }

    res.status(201).json(store.addImage({
      albumId,
      title,
      src: `/uploads/${req.file.filename}`,
      uploadedBy: user.username,
      uploadedById: user.id,
    }))
  })

  app.put('/api/images/:id/favorite', (req: Request, res: Response) => {
    const user = readUserForRequest(req)

    if (!user) {
      res.status(401).json({ error: 'Для продолжения войдите в аккаунт' })

      return
    }

    if (typeof req.body?.isFavorite !== 'boolean') {
      res.status(400).json({ error: 'Укажите состояние избранного' })

      return
    }

    const result = store.setImageFavorite(req.params.id, user.id, req.body.isFavorite)

    if (result.status === 'not-found') {
      res.status(404).json({ error: 'Изображение не найдено' })

      return
    }

    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Нет доступа к этому изображению' })

      return
    }

    res.json({ isFavorite: result.isFavorite })
  })

  app.put('/api/images/:id/favorite', (req: Request, res: Response) => {
    const user = readUserForRequest(req)

    if (!user) {
      res.status(401).json({ error: 'Для продолжения войдите в аккаунт' })

      return
    }

    if (typeof req.body?.isFavorite !== 'boolean') {
      res.status(400).json({ error: 'Укажите состояние избранного' })

      return
    }

    const result = store.setImageFavorite(req.params.id, user.id, req.body.isFavorite)

    if (result.status === 'not-found') {
      res.status(404).json({ error: 'Изображение не найдено' })

      return
    }

    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Нет доступа к этому изображению' })

      return
    }

    res.json({ isFavorite: result.isFavorite })
  })

  app.delete('/api/images/:id', (req: Request, res: Response) => {
    const user = readUserForRequest(req)

    if (!user) {
      res.status(401).json({ error: 'Для продолжения войдите в аккаунт' })

      return
    }

    const result = store.removeImage(req.params.id, user.id)

    if (result.status === 'not-found') {
      res.status(404).json({ error: 'Изображение не найдено' })

      return
    }

    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'Удалить изображение может только автор или владелец альбома' })

      return
    }

    const { image } = result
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
