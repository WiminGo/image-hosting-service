import { useState } from 'react'

import { ImageGallery } from '@image-host/ui'
import { useNavigate } from 'react-router-dom'

import { useAlbums } from '../context/albumsContext'

const FavoritesPage = () => {
  const navigate = useNavigate()
  const { albums, setFavorite } = useAlbums()
  const [error, setError] = useState('')
  const images = albums.flatMap((album) =>
    album.images
      .filter((image) => image.isFavorite)
      .map((image) => ({ ...image, albumTitle: album.title }))
  )

  const handleFavoriteToggle = (imageId: string) => {
    setError('')
    void setFavorite(imageId, false).catch((failure: Error) => setError(failure.message))
  }

  return (
    <>
      <h1 className="page-title">Избранное</h1>
      <p className="page-subtitle">Сохранённые вами изображения</p>
      {error && <p className="form-error" role="alert">{error}</p>}
      {images.length === 0 && <p className="status">В избранном пока нет изображений.</p>}
      <ImageGallery
        images={images}
        onImageClick={(image) => navigate(`/image/${image.id}`)}
        onFavoriteToggle={(image) => handleFavoriteToggle(image.id)}
      />
    </>
  )
}

export default FavoritesPage
