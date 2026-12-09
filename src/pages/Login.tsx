import { useState, type FormEvent } from 'react'
import { useAuth } from '../state/auth'
import { Button, Field, Card, inputClass } from '../ui'
import { isDemo } from '../lib/supabase'

export default function LoginPage() {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setMessage(null)
    try {
      if (mode === 'signin') {
        await signIn(email, password)
      } else {
        const { needsConfirmation } = await signUp(email, password)
        setMessage(
          needsConfirmation
            ? 'Ti abbiamo inviato un’email di conferma. Controlla la casella di posta.'
            : 'Account creato. Ora puoi accedere.',
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore imprevisto')
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <div className="text-center">
        <h1 className="font-display text-5xl text-accent">Cupido</h1>
        <p className="mt-2 text-sm text-muted">Ogni persona importante merita attenzione.</p>
      </div>
      <Card className="mt-8 p-6">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-line/40 p-1">
          <button
            type="button"
            onClick={() => setMode('signin')}
            className={`rounded-lg py-2 text-sm font-medium ${mode === 'signin' ? 'bg-card text-ink' : 'text-muted'}`}
          >
            Accedi
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`rounded-lg py-2 text-sm font-medium ${mode === 'signup' ? 'bg-card text-ink' : 'text-muted'}`}
          >
            Crea account
          </button>
        </div>
        <form onSubmit={onSubmit} className="mt-5 space-y-4">
          <Field label="Email">
            <input
              type="email"
              required
              className={inputClass}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@esempio.it"
            />
          </Field>
          <Field label="Password">
            <input
              type="password"
              required
              minLength={6}
              className={inputClass}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </Field>
          {error ? <p className="text-sm text-red-600">{error}</p> : null}
          {message ? <p className="text-sm text-ok">{message}</p> : null}
          <Button type="submit" className="w-full">
            {mode === 'signin' ? 'Accedi' : 'Crea account'}
          </Button>
        </form>
        {isDemo ? (
          <p className="mt-4 text-center text-xs text-muted">
            Modalità demo — accesso locale senza Supabase
          </p>
        ) : null}
      </Card>
    </div>
  )
}
