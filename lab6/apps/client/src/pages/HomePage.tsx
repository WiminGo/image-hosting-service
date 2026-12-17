import { useState } from 'react'

import { AlbumCard, Button, ImageGallery, Input, Select } from '@image-host/ui'
import { useNavigate } from 'react-router-dom'

import { useAlbums } from '../context/albumsContext'

import type { ImageGalleryItem } from '@image-host/ui'

const NO_COVER = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="4" height="3"%3E%3Crect width="4" height="3" fill="%23e2e8f0"/%3E%3C/svg%3E'

type SortOrder = 'newest' | 'oldest' | 'name'

const sortItems = <T extends { title: string, createdAt: string }>(items: T[], order: SortOrder): T[] =>
  [...items].sort((a, b) => {
    if (order === 'name') {
      return a.title.localeCompare(b.title, 'ru')
    }

    const timeDifference = Date.parse(a.createdAt) - Date.parse(b.createdAt)

    return (order === 'newest' ? -timeDifference : timeDifference)
      || a.title.localeCompare(b.title, 'ru')
  })

const HomePage = () => {
  const navigate = useNavigate()
  const { albums, addAlbum, removeAlbum, setFavorite } = useAlbums()
  const [formError, setFormError] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [favoriteError, setFavoriteError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingAlbumId, setDeletingAlbumId] = useState('')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [newAlbumTitle, setNewAlbumTitle] = useState('')
  const [newAlbumIsShared, setNewAlbumIsShared] = useState(false)
  const [search, setSearch] = useState('')
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest')
  const normalizedSearch = search.trim().toLocaleLowerCase('ru')
  const matchesSearch = (...values: (string | undefined)[]) =>
    !normalizedSearch || values.some((value) => value?.toLocaleLowerCase('ru').includes(normalizedSearch))
  const myAlbums = sortItems(
    albums.filter((album) => !album.isShared && matchesSearch(album.title)),
    sortOrder
  )
  const sharedAlbums = sortItems(
    albums.filter((album) => album.isShared && matchesSearch(album.title)),
    sortOrder
  )
  const images = sortItems(
    albums.flatMap((album) =>
      album.images
        .filter((image) =>
          matchesSearch(image.title, image.uploadedBy, album.title)
        )
        .map((image) => ({ ...image, albumTitle: album.title }))
    ),
    sortOrder
  )

  const handleCreateAlbum = async () => {
    const title = newAlbumTitle.trim()

    if (!title) {
      setFormError('Введите название альбома')

      return
    }

    setSaving(true)
    setFormError('')

    try {
      await addAlbum(title, newAlbumIsShared)
      setNewAlbumTitle('')
      setNewAlbumIsShared(false)
      setShowCreateForm(false)
    } catch (error) {
      setFormError((error as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteAlbum = async (albumId: string, title: string) => {
    if (!window.confirm(`Удалить альбом «${title}» и все изображения в нём?`)) {
      return
    }

    setDeleteError('')
    setDeletingAlbumId(albumId)

    try {
      await removeAlbum(albumId)
    } catch (failure) {
      setDeleteError(failure instanceof Error ? failure.message : 'Не удалось удалить альбом')
    } finally {
      setDeletingAlbumId('')
    }
  }

  const handleFavoriteToggle = (image: ImageGalleryItem) => {
    setFavorite(image.id, !image.isFavorite)
      .then(() => setFavoriteError(''))
      .catch((failure: Error) => setFavoriteError(failure.message))
  }

  return (
    <>
      <div className="page-head">
        <h1 className="page-title">Альбомы</h1>
        <Button
          label={showCreateForm ? 'Отмена' : '+ Создать альбом'}
          onClick={() => setShowCreateForm(!showCreateForm)}
        />
      </div>
      <p className="page-subtitle">
        Создавайте личные альбомы и делитесь коллекциями с другими
      </p>

      <div className="gallery-controls">
        <Input
          label="Поиск"
          value={search}
          onChange={setSearch}
          placeholder="Название альбома, фото или автор"
        />
        <Select
          label="Сортировка"
          value={sortOrder}
          onChange={(value) => {
            if (value === 'newest' || value === 'oldest' || value === 'name') {
              setSortOrder(value)
            }
          }}
          options={[
            { value: 'newest', label: 'Сначала новые' },
            { value: 'oldest', label: 'Сначала старые' },
            { value: 'name', label: 'По названию' },
          ]}
        />
      </div>

      {showCreateForm && (
        <div className="upload-form album-create-form">
          <Input
            label="Название нового альбома"
            value={newAlbumTitle}
            onChange={setNewAlbumTitle}
            placeholder="Например: Путешествие в горы"
          />
          <label className="share-toggle">
            <input
              type="checkbox"
              checked={newAlbumIsShared}
              onChange={(event) => setNewAlbumIsShared(event.target.checked)}
            />
            <span>
              <strong>Общий альбом</strong>
              <small>Все пользователи смогут просматривать альбом и добавлять изображения</small>
            </span>
          </label>
          {formError && <p className="form-error" role="alert">{formError}</p>}
          <div className="upload-form__actions">
            <Button label="Создать" onClick={handleCreateAlbum} disabled={saving} />
          </div>
        </div>
      )}

      {deleteError && <p className="form-error" role="alert">{deleteError}</p>}
      {favoriteError && <p className="form-error" role="alert">{favoriteError}</p>}
      <h2 className="home-section-title">Мои альбомы</h2>
      {myAlbums.length === 0 && (
        <p className="status">
          {normalizedSearch ? 'Личные альбомы по запросу не найдены.' : 'Личных альбомов пока нет.'}
        </p>
      )}
      <div className="albums-grid">
        {myAlbums.map((album) => (
          <AlbumCard
            key={album.id}
            title={album.title}
            coverUrl={album.coverUrl || NO_COVER}
            imagesCount={album.images.length}
            onClick={() => navigate(`/album/${album.id}`)}
            onDelete={album.canDelete ? () => void handleDeleteAlbum(album.id, album.title) : undefined}
            deleting={deletingAlbumId === album.id}
          />
        ))}
      </div>
      <h2 className="home-section-title">Общие альбомы</h2>
      {sharedAlbums.length === 0 && (
        <p className="status">
          {normalizedSearch ? 'Общие альбомы по запросу не найдены.' : 'Общих альбомов пока нет.'}
        </p>
      )}
      <div className="albums-grid">
        {sharedAlbums.map((album) => (
          <AlbumCard
            key={album.id}
            title={album.title}
            coverUrl={album.coverUrl || NO_COVER}
            imagesCount={album.images.length}
            onClick={() => navigate(`/album/${album.id}`)}
            onDelete={album.canDelete ? () => void handleDeleteAlbum(album.id, album.title) : undefined}
            deleting={deletingAlbumId === album.id}
          />
        ))}
      </div>
      <h2 className="home-section-title">Все изображения</h2>
      {images.length === 0 && (
        <p className="status">
          {normalizedSearch ? 'Изображения по запросу не найдены.' : 'Пока нет ни одного изображения.'}
        </p>
      )}
      <ImageGallery
        images={images}
        onImageClick={(image) => navigate(`/image/${image.id}`)}
        onFavoriteToggle={handleFavoriteToggle}
      />
    </>
  )
}

export default HomePage
