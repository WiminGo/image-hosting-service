import type { Album, Image } from '../types'

const request = async <T>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, init)

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null

    throw new Error(body?.error ?? `Ошибка сервера (${response.status})`)
  }

  return await response.json() as T
}

export const fetchAlbums = () => request<Album[]>('/api/albums')

export const createAlbum = (title: string, isShared: boolean) => request<Album>('/api/albums', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ title, isShared })
})

export const deleteAlbum = (id: string) => request<{ id: string }>(`/api/albums/${id}`, {
  method: 'DELETE',
})

export const uploadImage = (albumId: string, title: string, file: File) => {
  const form = new FormData()

  form.append('albumId', albumId)
  form.append('title', title)
  form.append('image', file)

  return request<Image>('/api/images', { method: 'POST', body: form })
}

export const deleteImage = (id: string) => request<Image>(`/api/images/${id}`, {
  method: 'DELETE'
})

export const setImageFavorite = (id: string, isFavorite: boolean) =>
  request<{ isFavorite: boolean }>(`/api/images/${id}/favorite`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isFavorite }),
  })
