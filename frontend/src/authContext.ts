import { createContext } from 'react'

export type AuthValue = {
  username: string | null
  setUsername: (username: string | null) => void
  sessionReady: boolean
}

export const AuthContext = createContext<AuthValue | null>(null)
