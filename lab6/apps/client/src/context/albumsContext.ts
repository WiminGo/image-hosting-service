import { createContext, useContext } from 'react'

import type { Album } from '../types'

export interface AlbumsState {
  albums: Album[]
  loading: boolean
  error: string
  reload: () => void
  addAlbum: (title: string) => Promise<void>
  addImage: (albumId: string, title: string, file: File) => Promise<void>
  removeImage: (id: string) => Promise<void>
}

export const AlbumsContext = createContext<AlbumsState | null>(null)

export const useAlbums = (): AlbumsState => {
  const state = useContext(AlbumsContext)

  if (!state) {
    throw new Error('useAlbums нужно использовать внутри AlbumsProvider')
  }

  return state
}
