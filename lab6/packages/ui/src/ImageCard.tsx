import React from 'react'

export interface ImageCardProps {
  src: string
  alt: string
  title?: string
  albumTitle?: string
  uploadedBy?: string
  isFavorite?: boolean
  onClick?: () => void
  onDelete?: () => void
  onFavoriteToggle?: () => void
}

export const ImageCard: React.FC<ImageCardProps> = ({
  src,
  alt,
  title,
  albumTitle,
  uploadedBy,
  isFavorite = false,
  onClick,
  onDelete,
  onFavoriteToggle,
}) => {
  return (
    <article className="ui-image-card">
      <button type="button" className="ui-image-card__preview" onClick={onClick}>
        <img src={src} alt={alt} className="ui-image-card__image" />
        {title && <div className="ui-image-card__title" title={title}>{title}</div>}
        {albumTitle && <div className="ui-image-card__album">{albumTitle}</div>}
        {uploadedBy && <div className="ui-image-card__uploader">Загрузил: {uploadedBy}</div>}
      </button>
      {(onFavoriteToggle || onDelete) && (
        <div className="ui-image-card__actions">
          {onFavoriteToggle && (
            <button
              type="button"
              className={`ui-image-card__favorite${isFavorite ? ' is-favorite' : ''}`}
              aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
              aria-pressed={isFavorite}
              onClick={onFavoriteToggle}
            >
              <span aria-hidden="true">{isFavorite ? '★' : '☆'}</span>
              {isFavorite ? 'В избранном' : 'В избранное'}
            </button>
          )}
          {onDelete && <button type="button" onClick={onDelete}>Удалить</button>}
        </div>
      )}
    </article>
  )
}