import { useState, type SubmitEvent } from 'react'
import { apiFetch } from '../api.ts'
import PasswordField from './PasswordField.tsx'
import CreateAccount from './CreateAccount.tsx'

function LoginForm({ onCreateAccount }: { onCreateAccount: () => void }) {
  const [error, setError] = useState('')
  const [locked, setLocked] = useState(false)
  const [signedIn, setSignedIn] = useState(false)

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

      setSignedIn(true)
    } catch {
      setError('Could not reach the server')
    } finally {
      setLocked(false)
    }
  }

  if (signedIn) {
    return (
      <>
        <h1>Login</h1>
        <p>Signed in.</p>
      </>
    )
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

function Login() {
  const [mode, setMode] = useState<'login' | 'register'>('login')

  return mode === 'login' ? (
    <LoginForm onCreateAccount={() => setMode('register')} />
  ) : (
    <CreateAccount onLogIn={() => setMode('login')} />
  )
}

export default Login
