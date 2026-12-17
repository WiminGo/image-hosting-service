/// <reference types="jest" />
import { fireEvent, render, screen } from '@testing-library/react'
import { ImageGallery } from './ImageGallery'

describe('ImageGallery', () => {
  it('renders image objects and routes the selected image and actions to callbacks', () => {
    const image = { id: 'image-1', src: '/test.jpg', title: 'Mountain' }
    const onImageClick = jest.fn()
    const onUpload = jest.fn()
    const onDelete = jest.fn()

    render(
      <ImageGallery
        images={[image]}
        albumTitle="Hiking"
        onImageClick={onImageClick}
        onUpload={onUpload}
        onDelete={onDelete}
      />
    )

    expect(screen.getByText('Hiking')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Mountain/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Загрузить' }))
    fireEvent.click(screen.getByRole('button', { name: 'Удалить' }))

    expect(onImageClick).toHaveBeenCalledWith(image)
    expect(onUpload).toHaveBeenCalledTimes(1)
    expect(onDelete).toHaveBeenCalledWith(image)
  })
})
