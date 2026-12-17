export interface Image {
  id: string
  albumId: string
  title: string
  src: string
  createdAt: string
  uploadedBy?: string
  canDelete?: boolean
  isFavorite?: boolean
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
