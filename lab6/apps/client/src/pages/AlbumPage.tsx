import { useState } from 'react'

import { Button, ImageGallery } from '@image-host/ui'
import { useParams, useNavigate } from 'react-router-dom'

import NotFoundPage from './NotFoundPage'
import { useAlbums } from '../context/albumsContext'

const AlbumPage = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { albums, removeImage, setFavorite } = useAlbums()
  const [error, setError] = useState('')
  const album = albums.find((item) => item.id === id)

  if (!album) {
    return <NotFoundPage message="Альбом не найден" />
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="page-title">{album.title}</h1>
          <p className="album-visibility">{album.isShared ? 'Общий альбом' : 'Личный альбом'}</p>
          <p className="page-subtitle">
            {album.images.length} {album.images.length === 1 ? 'изображение' : 'изображений'} в этом альбоме
          </p>
        </div>
        <Button label="Загрузить в этот альбом" onClick={() => navigate(`/upload?albumId=${album.id}`)} />
      </div>
      {album.images.length === 0 && (
        <p className="status">В альбоме пока пусто. Добавьте первое изображение.</p>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
      <ImageGallery
        images={album.images}
        albumTitle={album.title}
        onImageClick={(image) => navigate(`/image/${image.id}`)}
        onDelete={(image) => {
          setError('')
          void removeImage(image.id).catch((failure: Error) => setError(failure.message))
        }}
        onFavoriteToggle={(image) => {
          setError('')
          void setFavorite(image.id, !image.isFavorite).catch((failure: Error) => setError(failure.message))
        }}
      />
    </>
  )
}

export default AlbumPage