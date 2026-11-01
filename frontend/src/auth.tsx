import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { apiFetch } from './api.ts'

type AuthValue = {
  username: string | null
  setUsername: (username: string | null) => void
  sessionReady: boolean
}

const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [username, setUsername] = useState<string | null>(null)
  const [sessionReady, setSessionReady] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function loadSession() {
      try {
        const response = await apiFetch('/me')
        if (!response.ok) {
          return // 401 → stay signed out
        }
        const body = (await response.json()) as { username: string }
        if (!cancelled) {
          setUsername(body.username)
        }
      } catch {
        // network error → stay signed out
      } finally {
        if (!cancelled) {
          setSessionReady(true)
        }
      }
    }

    void loadSession()

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <AuthContext.Provider value={{ username, setUsername, sessionReady }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === null) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
