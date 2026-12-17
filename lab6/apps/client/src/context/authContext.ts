import { createContext, useContext } from 'react'

import type { AuthUser } from '../api/auth'

export interface AuthState {
  user: AuthUser | null
  loading: boolean
  error: string
  register: (username: string, email: string, password: string) => Promise<void>
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)

export const useAuth = (): AuthState => {
  const state = useContext(AuthContext)

  if (!state) {
    throw new Error('useAuth нужно использовать внутри AuthProvider')
  }

  return state
}
