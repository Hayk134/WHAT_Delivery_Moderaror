import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from 'react'
import { getMe, login as loginRequest } from './api'
import type { AccountProfile, AuthTokenResponse } from '../types/api'

interface SessionState extends AuthTokenResponse {
  me: AccountProfile
}

interface AuthContextValue {
  session: SessionState | null
  token: string | null
  isBootstrapping: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

const STORAGE_KEY = 'moderator-console.session'
const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<SessionState | null>(loadStoredSession)
  const [isBootstrapping, setIsBootstrapping] = useState(() => Boolean(loadStoredSession()))

  useEffect(() => {
    if (!session) {
      setIsBootstrapping(false)
      return
    }

    const currentSession = session
    let cancelled = false

    async function verifySession() {
      try {
        const me = await getMe(currentSession.accessToken)

        if (me.role !== 'MODERATOR') {
          throw new Error('Этот аккаунт не имеет доступа к кабинету модератора.')
        }

        if (cancelled) {
          return
        }

        const nextSession: SessionState = { ...currentSession, me }
        setSession(nextSession)
        persistSession(nextSession)
      } catch {
        if (!cancelled) {
          clearStoredSession()
          setSession(null)
        }
      } finally {
        if (!cancelled) {
          setIsBootstrapping(false)
        }
      }
    }

    void verifySession()

    return () => {
      cancelled = true
    }
  }, [session?.accessToken])

  async function login(email: string, password: string) {
    const response = await loginRequest({ email, password })

    if (response.role !== 'MODERATOR') {
      throw new Error('Вход разрешен только для аккаунтов модератора.')
    }

    const me = await getMe(response.accessToken)

    if (me.role !== 'MODERATOR') {
      throw new Error('Профиль не относится к модераторскому контуру.')
    }

    const nextSession: SessionState = { ...response, me }
    setSession(nextSession)
    persistSession(nextSession)
  }

  function logout() {
    clearStoredSession()
    setSession(null)
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        token: session?.accessToken ?? null,
        isBootstrapping,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }

  return context
}

function loadStoredSession() {
  if (typeof window === 'undefined') {
    return null
  }

  const raw = window.localStorage.getItem(STORAGE_KEY)

  if (!raw) {
    return null
  }

  try {
    return JSON.parse(raw) as SessionState
  } catch {
    window.localStorage.removeItem(STORAGE_KEY)
    return null
  }
}

function persistSession(session: SessionState) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
}

function clearStoredSession() {
  window.localStorage.removeItem(STORAGE_KEY)
}
