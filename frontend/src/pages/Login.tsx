import { useState, type SubmitEvent } from 'react'
import { apiFetch } from '../api.ts'
import { useAuth } from '../auth.tsx'
import PasswordField from './PasswordField.tsx'
import CreateAccount from './CreateAccount.tsx'

function readAuthSearch() {
  const params = new URLSearchParams(window.location.search)
  const next = params.get('next')
  const safeNext =
    next && next.startsWith('/') && !next.startsWith('//') ? next : null
  return {
    mode: params.get('mode') === 'register' ? 'register' : 'login',
    next: safeNext,
  } as const
}

function goToPath(path: string) {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function LoginForm({
  onCreateAccount,
  next,
}: {
  onCreateAccount: () => void
  next: string | null
}) {
  const [error, setError] = useState('')
  const [locked, setLocked] = useState(false)
  const { setUsername } = useAuth()

  async function login(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setLocked(true)

    const form = new FormData(event.currentTarget)
    const username = String(form.get('username') ?? '')
    const password = String(form.get('password') ?? '')

    try {
      const response = await apiFetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })

      if (!response.ok) {
        setError('Invalid credentials')
        return
      }

      // Server stores usernames lowercase; match /me after reload.
      setUsername(username.toLowerCase())
      if (next) {
        goToPath(next)
      }
    } catch {
      setError('Could not reach the server')
    } finally {
      setLocked(false)
    }
  }

  return (
    <>
      <h1>Login</h1>
      <p className="auth-switch-line">
        Need an account?{' '}
        <button type="button" className="auth-switch" onClick={onCreateAccount}>
          Create Account
        </button>
      </p>
      <form className="auth-form" onSubmit={login}>
        <label>
          Username
          <input name="username" type="text" autoComplete="username" required />
        </label>
        <PasswordField
          name="password"
          label="Password"
          autoComplete="current-password"
          required
        />
        <button type="submit" disabled={locked}>
          {locked ? 'Logging In...' : 'Login'}
        </button>
        {error ? <p className="form-error">{error}</p> : null}
      </form>
    </>
  )
}

function SignedInAccount({ username }: { username: string }) {
  const [error, setError] = useState('')
  const [locked, setLocked] = useState(false)
  const { setUsername } = useAuth()

  async function logout() {
    setError('')
    setLocked(true)
    try {
      const response = await apiFetch('/logout', { method: 'POST' })
      if (!response.ok) {
        setError('Could not log out')
        return
      }
      setUsername(null)
    } catch {
      setError('Could not reach the server')
    } finally {
      setLocked(false)
    }
  }

  return (
    <>
      <h1>Account</h1>
      <p className="auth-signed-in-line">
        Signed in as <strong>{username}</strong>
      </p>
      <section className="auth-preferences" aria-labelledby="preferences-heading">
        <h2 id="preferences-heading">Preferences</h2>
        <p className="auth-preferences-stub">
          Profile preferences will live here later (email, recovery options, and
          similar account settings).
        </p>
      </section>
      <div className="auth-form">
        <button type="button" onClick={() => void logout()} disabled={locked}>
          {locked ? 'Logging Out...' : 'Log out'}
        </button>
        {error ? <p className="form-error">{error}</p> : null}
      </div>
    </>
  )
}

function Login() {
  const { username, sessionReady } = useAuth()
  const initial = readAuthSearch()
  const [mode, setMode] = useState<'login' | 'register'>(initial.mode)
  const next = initial.next

  if (!sessionReady) {
    return null
  }

  if (username) {
    return <SignedInAccount username={username} />
  }

  return mode === 'login' ? (
    <LoginForm
      next={next}
      onCreateAccount={() => setMode('register')}
    />
  ) : (
    <CreateAccount next={next} onLogIn={() => setMode('login')} />
  )
}

export default Login
