import React from 'react'

export interface ImageCardProps {
  src: string
  alt: string
  title?: string
  albumTitle?: string
  onClick?: () => void
  onUpload?: () => void
  onDelete?: () => void
}

export const ImageCard: React.FC<ImageCardProps> = ({
  src,
  alt,
  title,
  albumTitle,
  onClick,
  onUpload,
  onDelete,
}) => {
  return (
    <article className="ui-image-card">
      <button type="button" className="ui-image-card__preview" onClick={onClick}>
        <img src={src} alt={alt} className="ui-image-card__image" />
        {title && <div className="ui-image-card__title" title={title}>{title}</div>}
        {albumTitle && <div className="ui-image-card__album">{albumTitle}</div>}
      </button>
      {(onUpload || onDelete) && (
        <div className="ui-image-card__actions">
          {onUpload && <button type="button" onClick={onUpload}>Загрузить</button>}
          {onDelete && <button type="button" onClick={onDelete}>Удалить</button>}
        </div>
      )}
    </article>
  )
}