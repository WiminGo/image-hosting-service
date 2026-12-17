import React from 'react'

import { ImageCard } from './ImageCard'

export interface ImageGalleryItem {
  id: string
  src: string
  title: string
}

export interface ImageGalleryProps {
  images: ImageGalleryItem[]
  albumTitle: string
  onImageClick: (image: ImageGalleryItem) => void
  onUpload: () => void
  onDelete: (image: ImageGalleryItem) => void
}

export const ImageGallery: React.FC<ImageGalleryProps> = ({
  images,
  albumTitle,
  onImageClick,
  onUpload,
  onDelete,
}) => (
  <div className="images-grid">
    {images.map((image) => (
      <ImageCard
        key={image.id}
        src={image.src}
        alt={image.title}
        title={image.title}
        albumTitle={albumTitle}
        onClick={() => onImageClick(image)}
        onUpload={onUpload}
        onDelete={() => onDelete(image)}
      />
    ))}
  </div>
)
