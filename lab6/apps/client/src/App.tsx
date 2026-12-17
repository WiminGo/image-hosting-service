import { useState } from 'react'

import { Header } from '@image-host/ui'
import { Routes, Route, Link, Navigate, useNavigate } from 'react-router-dom'

import AlbumsGate from './components/AlbumsGate'
import { AlbumsProvider } from './context/AlbumsProvider'
import { useAuth } from './context/authContext'
import AlbumPage from './pages/AlbumPage'
import AuthPage from './pages/AuthPage'
import FavoritesPage from './pages/FavoritesPage'
import HomePage from './pages/HomePage'
import ImageViewerPage from './pages/ImageViewerPage'
import NotFoundPage from './pages/NotFoundPage'
import UploadPage from './pages/UploadPage'

function App() {
  const navigate = useNavigate()
  const { user, loading, error, logout } = useAuth()
  const [logoutError, setLogoutError] = useState('')

  if (loading) {
    return <p className="status">Проверка входа…</p>
  }

  if (error && !user) {
    return <p className="status form-error" role="alert">{error}</p>
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/register" element={<AuthPage mode="register" />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  const handleLogout = async () => {
    setLogoutError('')

    try {
      await logout()
      navigate('/login', { replace: true })
    } catch (failure) {
      setLogoutError(failure instanceof Error ? failure.message : 'Не удалось выйти')
    }
  }

  return (
    <div className="app">
      <Header title="Coursework Gallery" onLogoClick={() => navigate('/')}>
        <Link to="/">Альбомы</Link>
        <Link to="/favorites">Избранное</Link>
        <Link to="/upload">Загрузить</Link>
        <span className="auth-email">{user.username || user.email}</span>
        <button className="auth-logout" type="button" onClick={handleLogout}>Выйти</button>
      </Header>
      <main className="app__content">
        {logoutError && <p className="form-error" role="alert">{logoutError}</p>}
        <AlbumsProvider key={user.id}>
          <AlbumsGate>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/favorites" element={<FavoritesPage />} />
              <Route path="/album/:id" element={<AlbumPage />} />
              <Route path="/upload" element={<UploadPage />} />
              <Route path="/image/:id" element={<ImageViewerPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </AlbumsGate>
        </AlbumsProvider>
      </main>
    </div>
  )
}

export default App