import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { AlbumsContext } from './albumsContext'
import {
  createAlbum,
  deleteAlbum,
  deleteImage,
  fetchAlbums,
  setImageFavorite,
  uploadImage,
} from '../api/albums'

import type { Album } from '../types'

export const AlbumsProvider = ({ children }: { children: ReactNode }) => {
  const [albums, setAlbums] = useState<Album[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    fetchAlbums()
      .then(setAlbums)
      .catch(() => setError('Не удалось загрузить альбомы. Проверьте, что сервер запущен.'))
      .finally(() => setLoading(false))
  }, [attempt])

  const reload = () => {
    setError('')
    setLoading(true)
    setAttempt((value) => value + 1)
  }

  const addAlbum = async (title: string, isShared: boolean) => {
    const album = await createAlbum(title, isShared)

    setAlbums((list) => [...list, album])
  }

  const removeAlbum = async (id: string) => {
    await deleteAlbum(id)
    setAlbums((list) => list.filter((album) => album.id !== id))
  }

  const addImage = async (albumId: string, title: string, file: File) => {
    const image = await uploadImage(albumId, title, file)

    setAlbums((list) => list.map((album) => album.id === albumId
      ? { ...album, coverUrl: album.coverUrl || image.src, images: [...album.images, image] }
      : album))
  }

  const removeImage = async (id: string) => {
    const image = await deleteImage(id)

    setAlbums((list) => list.map((album) => {
      if (album.id !== image.albumId) {
        return album
      }

      const images = album.images.filter((item) => item.id !== id)

      return {
        ...album,
        images,
        coverUrl: album.coverUrl === image.src ? images[0]?.src ?? '' : album.coverUrl,
      }
    }))
  }

  const setFavorite = async (id: string, isFavorite: boolean) => {
    const result = await setImageFavorite(id, isFavorite)

    setAlbums((list) => list.map((album) => ({
      ...album,
      images: album.images.map((image) =>
        image.id === id ? { ...image, isFavorite: result.isFavorite } : image
      ),
    })))
  }

  return (
    <AlbumsContext.Provider
      value={{ albums, loading, error, reload, addAlbum, removeAlbum, addImage, removeImage, setFavorite }}
    >
      {children}
    </AlbumsContext.Provider>
  )
}
