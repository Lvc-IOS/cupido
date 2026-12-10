import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { getSupabase, isDemo } from '../lib/supabase'

export type AuthStatus = 'loading' | 'signedOut' | 'signedIn'

interface AuthContextValue {
  status: AuthStatus
  email?: string
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<{ needsConfirmation: boolean }>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function translateAuthError(message: string): string {
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials')) return 'Email o password non valide.'
  if (lower.includes('already registered')) return 'Esiste già un account con questa email.'
  if (lower.includes('password should be at least')) return 'La password deve contenere almeno 6 caratteri.'
  return `Errore di autenticazione: ${message}`
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>(isDemo ? 'signedIn' : 'loading')
  const [email, setEmail] = useState<string | undefined>(isDemo ? 'demo@cupido.example' : undefined)

  useEffect(() => {
    if (isDemo) {
      setStatus('signedIn')
      setEmail('demo@cupido.example')
      return
    }

    const supabase = getSupabase()
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setStatus('signedIn')
        setEmail(session.user.email ?? undefined)
      } else {
        setStatus('signedOut')
        setEmail(undefined)
      }
    })

    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setStatus('signedIn')
        setEmail(data.session.user.email ?? undefined)
      } else {
        setStatus('signedOut')
        setEmail(undefined)
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const value = useMemo<AuthContextValue>(() => {
    return {
      status,
      email,
      async signIn(email, password) {
        const { error } = await getSupabase().auth.signInWithPassword({ email, password })
        if (error) throw new Error(translateAuthError(error.message))
      },
      async signUp(email, password) {
        const { data, error } = await getSupabase().auth.signUp({ email, password })
        if (error) throw new Error(translateAuthError(error.message))
        return { needsConfirmation: !data.session }
      },
      async signOut() {
        if (isDemo) {
          setStatus('signedOut')
          setEmail(undefined)
          return
        }
        await getSupabase().auth.signOut()
      },
    }
  }, [status, email])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth deve essere usato dentro AuthProvider')
  return ctx
}
