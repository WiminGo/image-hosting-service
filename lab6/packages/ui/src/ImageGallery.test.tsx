/// <reference types="jest" />
import { fireEvent, render, screen } from '@testing-library/react'
import { ImageGallery } from './ImageGallery'

describe('ImageGallery', () => {
  it('renders image objects and routes the selected image and actions to callbacks', () => {
    const image = {
      id: 'image-1',
      src: '/test.jpg',
      title: 'Mountain',
      albumTitle: 'Hiking',
      uploadedBy: 'kai',
      canDelete: true,
      isFavorite: false,
    }
    const onImageClick = jest.fn()
    const onDelete = jest.fn()
    const onFavoriteToggle = jest.fn()

    render(
      <ImageGallery
        images={[image]}
        onImageClick={onImageClick}
        onDelete={onDelete}
        onFavoriteToggle={onFavoriteToggle}
      />
    )

    expect(screen.getByText('Hiking')).toBeInTheDocument()
    expect(screen.getByText('Загрузил: kai')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Mountain/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Удалить' }))
    fireEvent.click(screen.getByRole('button', { name: 'В избранное' }))

    expect(onImageClick).toHaveBeenCalledWith(image)
    expect(screen.queryByRole('button', { name: 'Загрузить' })).not.toBeInTheDocument()
    expect(onDelete).toHaveBeenCalledWith(image)
    expect(onFavoriteToggle).toHaveBeenCalledWith(image)
  })

  it('hides delete action when the current user lacks permission', () => {
    const image = { id: 'image-2', src: '/test.jpg', title: 'Mountain', canDelete: false }

    render(
      <ImageGallery
        images={[image]}
        onImageClick={jest.fn()}
        onDelete={jest.fn()}
      />
    )

    expect(screen.queryByRole('button', { name: 'Удалить' })).not.toBeInTheDocument()
  })
})
