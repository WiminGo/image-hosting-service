import React from 'react'

export interface AlbumCardProps {
  title: string
  coverUrl: string
  imagesCount: number
  onClick?: () => void
  onDelete?: () => void
  deleting?: boolean
}

export const AlbumCard: React.FC<AlbumCardProps> = ({
  title,
  coverUrl,
  imagesCount,
  onClick,
  onDelete,
  deleting = false,
}) => {
  return (
    <article className="ui-album-card">
      <button type="button" className="ui-album-card__preview" onClick={onClick}>
        <div className="ui-album-card__cover">
          <img src={coverUrl} alt={title} />
        </div>
        <div className="ui-album-card__info">
          <h3 className="ui-album-card__title">{title}</h3>
          <span className="ui-album-card__count">
            {imagesCount} {imagesCount === 1 ? 'изображение' : 'изображений'}
          </span>
        </div>
      </button>
      {onDelete && (
        <div className="ui-album-card__actions">
          <button type="button" onClick={onDelete} disabled={deleting}>
            {deleting ? 'Удаление…' : 'Удалить альбом'}
          </button>
        </div>
      )}
    </article>
  )
}