import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { AuthContext } from './authContext'
import * as authApi from '../api/auth'

import type { AuthUser } from '../api/auth'

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    authApi.getCurrentUser()
      .then((currentUser) => {
        if (active) {
          setUser(currentUser)
        }
      })
      .catch((failure: Error) => {
        if (active) {
          setError(failure.message)
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [])

  const register = async (username: string, email: string, password: string) => {
    const registeredUser = await authApi.register(username, email, password)

    setUser(registeredUser)
    setError('')
  }

  const login = async (email: string, password: string) => {
    const loggedInUser = await authApi.login(email, password)

    setUser(loggedInUser)
    setError('')
  }

  const logout = async () => {
    await authApi.logout()
    setUser(null)
  }

  return (
    <AuthContext.Provider value={{ user, loading, error, register, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}
