export interface AuthUser {
  id: string
  email: string
  username: string
}

const request = async <T>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, { ...init, credentials: 'same-origin' })

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null

    throw new Error(body?.error ?? `Ошибка сервера (${response.status})`)
  }

  return await response.json() as T
}

const postCredentials = (url: string, email: string, password: string) => request<AuthUser>(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ email, password }),
})

export const register = (username: string, email: string, password: string) => request<AuthUser>('/api/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ username, email, password }),
})

export const login = (email: string, password: string) =>
  postCredentials('/api/auth/login', email, password)

export const getCurrentUser = async (): Promise<AuthUser | null> => {
  const response = await fetch('/api/auth/me', { credentials: 'same-origin' })

  if (response.status === 401) {
    return null
  }

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null

    throw new Error(body?.error ?? `Ошибка сервера (${response.status})`)
  }

  return await response.json() as AuthUser
}

export const logout = async (): Promise<void> => {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'same-origin',
  })

  if (!response.ok) {
    const body = await response.json().catch(() => null) as { error?: string } | null

    throw new Error(body?.error ?? `Ошибка сервера (${response.status})`)
  }
}
