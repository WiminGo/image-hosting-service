import { useState } from 'react'
import type { FormEvent } from 'react'

import { Link, useNavigate } from 'react-router-dom'

import { useAuth } from '../context/authContext'

interface AuthPageProps {
  mode: 'login' | 'register'
}

const AuthPage = ({ mode }: AuthPageProps) => {
  const navigate = useNavigate()
  const { login, register } = useAuth()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const isRegister = mode === 'register'

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSaving(true)

    try {
      if (isRegister) {
        await register(username, email, password)
      } else {
        await login(email, password)
      }

      navigate('/', { replace: true })
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не удалось выполнить запрос')
      setSaving(false)
    }
  }

  return (
    <main className="auth-page">
      <form className="auth-form" onSubmit={handleSubmit}>
        <h1 className="page-title">{isRegister ? 'Создать аккаунт' : 'Вход'}</h1>
        {isRegister && (
          <label className="ui-input">
            <span className="ui-input__label">Имя пользователя</span>
            <input
              className="ui-input__field"
              type="text"
              autoComplete="nickname"
              maxLength={40}
              required
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
          </label>
        )}
        <label className="ui-input">
          <span className="ui-input__label">Электронная почта</span>
          <input
            className="ui-input__field"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </label>
        <label className="ui-input">
          <span className="ui-input__label">Пароль</span>
          <input
            className="ui-input__field"
            type="password"
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            minLength={isRegister ? 8 : undefined}
            maxLength={128}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="ui-button" type="submit" disabled={saving}>
          {saving ? 'Подождите…' : isRegister ? 'Зарегистрироваться' : 'Войти'}
        </button>
        <p>
          {isRegister ? 'Уже есть аккаунт?' : 'Ещё нет аккаунта?'}{' '}
          <Link to={isRegister ? '/login' : '/register'}>
            {isRegister ? 'Войти' : 'Зарегистрироваться'}
          </Link>
        </p>
      </form>
    </main>
  )
}

export default AuthPage
