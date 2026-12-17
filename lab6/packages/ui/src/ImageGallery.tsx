import React from 'react'

import { ImageCard } from './ImageCard'

export interface ImageGalleryItem {
  id: string
  src: string
  title: string
  createdAt?: string
  albumTitle?: string
  uploadedBy?: string
  canDelete?: boolean
  isFavorite?: boolean
}

export interface ImageGalleryProps {
  images: ImageGalleryItem[]
  albumTitle?: string
  onImageClick: (image: ImageGalleryItem) => void
  onDelete?: (image: ImageGalleryItem) => void
  onFavoriteToggle?: (image: ImageGalleryItem) => void
}

export const ImageGallery: React.FC<ImageGalleryProps> = ({
  images,
  albumTitle,
  onImageClick,
  onDelete,
  onFavoriteToggle,
}) => (
  <div className="images-grid">
    {images.map((image) => (
      <ImageCard
        key={image.id}
        src={image.src}
        alt={image.title}
        title={image.title}
        albumTitle={image.albumTitle ?? albumTitle}
        uploadedBy={image.uploadedBy}
        isFavorite={image.isFavorite}
        onClick={() => onImageClick(image)}
        onDelete={onDelete && image.canDelete ? () => onDelete(image) : undefined}
        onFavoriteToggle={onFavoriteToggle ? () => onFavoriteToggle(image) : undefined}
      />
    ))}
  </div>
)
