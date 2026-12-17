/// <reference types="jest" />
import { render, screen, fireEvent } from '@testing-library/react'
import { ImageCard } from './ImageCard'

describe('ImageCard', () => {
  it('renders image with alt text', () => {
    render(<ImageCard src="/test.jpg" alt="Test image" />)
    expect(screen.getByAltText('Test image')).toBeInTheDocument()
  })

  it('renders title and calls onClick', () => {
    const handleClick = jest.fn()
    render(<ImageCard src="/test.jpg" alt="Test" title="My Photo" onClick={handleClick} />)
    expect(screen.getByText('My Photo')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button'))
    expect(handleClick).toHaveBeenCalledTimes(1)
  })

  it('renders without title', () => {
    render(<ImageCard src="/test.jpg" alt="No title" />)
    expect(screen.queryByText(/.+/)).not.toBeInTheDocument()
  })

  it('shows the full title and album name and invokes its actions', () => {
    const handleUpload = jest.fn()
    const handleDelete = jest.fn()
    const fullTitle = 'A very long image title'

    render(
      <ImageCard
        src="/test.jpg"
        alt={fullTitle}
        title={fullTitle}
        albumTitle="Summer"
        onUpload={handleUpload}
        onDelete={handleDelete}
      />
    )

    expect(screen.getByText('Summer')).toBeInTheDocument()
    expect(screen.getByText(fullTitle)).toHaveAttribute('title', fullTitle)
    fireEvent.click(screen.getByRole('button', { name: 'Загрузить' }))
    fireEvent.click(screen.getByRole('button', { name: 'Удалить' }))
    expect(handleUpload).toHaveBeenCalledTimes(1)
    expect(handleDelete).toHaveBeenCalledTimes(1)
  })
})