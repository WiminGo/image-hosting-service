import { useState } from 'react'

import { Button, Input, FileUpload, Select } from '@image-host/ui'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { useAlbums } from '../context/albumsContext'

const UploadPage = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { albums, addImage } = useAlbums()
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [title, setTitle] = useState('')
  const [selectedAlbumId, setSelectedAlbumId] = useState(params.get('albumId') ?? '')
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const albumOptions = albums.map((album) => ({
    value: album.id,
    label: album.isShared ? `${album.title} · Общий` : album.title
  }))

  const handleUpload = async () => {
    if (!selectedFile || !title.trim() || !selectedAlbumId) {
      setError('Выберите файл, введите название и выберите альбом')

      return
    }

    setSaving(true)
    setError('')

    try {
      await addImage(selectedAlbumId, title.trim(), selectedFile)
      navigate(`/album/${selectedAlbumId}`)
    } catch (failure) {
      setError((failure as Error).message)
      setSaving(false)
    }
  }

  if (albums.length === 0) {
    return <p className="status">Сначала <Link to="/">создайте альбом</Link>.</p>
  }

  return (
    <>
      <h1 className="page-title">Загрузка изображения</h1>
      <p className="page-subtitle">
        Добавьте изображение в личный или общий альбом
      </p>
      <div className="upload-form">
        <FileUpload onFileSelect={setSelectedFile} />
        <Input
          label="Название изображения"
          value={title}
          onChange={setTitle}
          placeholder="Например: Закат на море"
        />
        <Select
          label="Альбом"
          value={selectedAlbumId}
          onChange={setSelectedAlbumId}
          options={albumOptions}
          placeholder="Выберите альбом..."
        />
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="upload-form__actions">
          <Button label={saving ? 'Отправка…' : 'Загрузить'} onClick={handleUpload} disabled={saving} />
        </div>
      </div>
    </>
  )
}

export default UploadPage