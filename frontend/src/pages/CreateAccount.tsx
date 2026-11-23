import { useEffect, useState, type SubmitEvent } from 'react'
import { apiFetch } from '../api.ts'
import { useAuth } from '../auth.tsx'
import PasswordField from './PasswordField.tsx'
import RecoveryCodeView from './RecoveryCodeView.tsx'

const passwordChecks = [
  {
    id: 'minLength',
    label: 'Minimum length 10 characters',
    check: (password: string) => password.length >= 10,
  },
  {
    id: 'uppercase',
    label: 'At least one uppercase letter',
    check: (password: string) => /[A-Z]/.test(password),
  },
  {
    id: 'lowercase',
    label: 'At least one lowercase letter',
    check: (password: string) => /[a-z]/.test(password),
  },
  {
    id: 'digits',
    label: 'At least one digit',
    check: (password: string) => /[0-9]/.test(password),
  },
  {
    id: 'special',
    label: 'At least one symbol',
    check: (password: string) => /[^A-Za-z0-9]/.test(password),
  },
  {
    id: 'trim',
    label: 'No leading or trailing spaces',
    check: (password: string) => password.length > 0 && password === password.trim(),
  },
] as const

const usernamePattern = /^[A-Za-z0-9]{7,32}$/

function goToPath(path: string) {
  window.history.pushState(null, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

function CreateAccount({
  onLogIn,
  next,
}: {
  onLogIn: () => void
  next: string | null
}) {
  const { setUsername: setAuthUsername } = useAuth()
  const [error, setError] = useState('')
  const [locked, setLocked] = useState(false)
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [username, setUsername] = useState('')
  const [usernameStatus, setUsernameStatus] = useState('invalid')

  const checksPass = passwordChecks.every((rule) => rule.check(password))
  const passwordsMatch = password !== '' && password === passwordConfirmation
  const formReady = usernameStatus === 'valid' && checksPass && passwordsMatch

  useEffect(() => {
    if (!usernamePattern.test(username)) {
      setUsernameStatus('invalid')
      return
    }

    setUsernameStatus('pending')

    const handle = window.setTimeout(async () => {
      try {
        setUsernameStatus('checking')
        const response = await apiFetch(
          `/username/available?username=${encodeURIComponent(username)}`,
        )

        if (!response.ok) {
          setUsernameStatus(response.status === 400 ? 'invalid' : 'error')
          return
        }

        const body = (await response.json()) as { available: boolean }
        setUsernameStatus(body.available ? 'valid' : 'invalid')
      } catch {
        setUsernameStatus('error')
      }
    }, 1000)

    return () => window.clearTimeout(handle)
  }, [username])

  async function register(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')

    if (!formReady) {
      setError('Complete the username and password checks to continue.')
      return
    }

    setLocked(true)

    try {
      const response = await apiFetch('/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })

      if (!response.ok) {
        if (response.status === 409) {
          setError('That username is already taken')
        } else if (response.status === 400) {
          setError('Check the username and password rules')
        } else {
          setError('Something went wrong')
        }
        return
      }

      const body = (await response.json()) as { recoveryCode?: string }
      setRecoveryCode(body.recoveryCode ?? '')
    } catch {
      setError('Could not reach the server')
    } finally {
      setLocked(false)
    }
  }

  async function completeAfterRecoverySaved() {
    setError('')
    setLocked(true)

    try {
      const response = await apiFetch('/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      })

      if (!response.ok) {
        setError('Account created, but sign-in failed. Please log in.')
        return
      }

      setAuthUsername(username.toLowerCase())
      setPassword('')
      setPasswordConfirmation('')
      if (next) {
        goToPath(next)
      }
    } catch {
      setError('Account created, but sign-in failed. Please log in.')
    } finally {
      setLocked(false)
    }
  }

  if (recoveryCode) {
    return (
      <>
        <RecoveryCodeView
          recoveryCode={recoveryCode}
          locked={locked}
          onSaved={() => void completeAfterRecoverySaved()}
        />
        {error ? (
          <p className="form-error">
            {error}{' '}
            <button type="button" className="auth-switch" onClick={onLogIn}>
              Log in
            </button>
          </p>
        ) : null}
      </>
    )
  }

  return (
    <>
      <h1>Create Account</h1>
      <p className="auth-switch-line">
        Already have an account?{' '}
        <button type="button" className="auth-switch" onClick={onLogIn}>
          Log In
        </button>
      </p>
      <form className="auth-form" onSubmit={register}>
        <label>
          Username
          <div className="username-field">
            <input
              name="username"
              type="text"
              autoComplete="username"
              required
              minLength={7}
              maxLength={32}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
            />
            <span
              className="username-status"
              data-status={usernameStatus}
              aria-live="polite"
            >
              {usernameStatus === 'checking' ? (
                <span className="spinner" aria-label="Checking username availability" />
              ) : null}
              {usernameStatus === 'pending' ? '...' : null}
              {usernameStatus === 'valid' ? '✓' : null}
              {usernameStatus === 'invalid' || usernameStatus === 'error' ? '✗' : null}
            </span>
          </div>
          <span className="field-help">Letters and numbers only, 7–32 characters.</span>
        </label>
        <PasswordField
          name="password"
          label="Password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <ul className="password-checks">
          {passwordChecks.map((rule) => {
            const met = rule.check(password)
            return (
              <li key={rule.id} className={met ? 'ok' : 'bad'}>
                {met ? '✓' : '✗'} {rule.label}
              </li>
            )
          })}
          <li className={passwordsMatch ? 'ok' : 'bad'}>
            {passwordsMatch ? '✓' : '✗'} Passwords match
          </li>
        </ul>
        <PasswordField
          name="passwordConfirmation"
          label="Password confirmation"
          autoComplete="new-password"
          required
          value={passwordConfirmation}
          onChange={(event) => setPasswordConfirmation(event.target.value)}
        />
        <div className="register-actions">
          <button
            type="submit"
            className="register-submit"
            disabled={locked || !formReady}
            data-ready={formReady ? 'true' : undefined}
          >
            {locked ? 'Creating Account...' : 'Create Account'}
          </button>
          {!formReady ? (
            <p className="field-help register-hint">
              Complete the username and password checks to continue.
            </p>
          ) : null}
        </div>
        {error ? <p className="form-error">{error}</p> : null}
      </form>
    </>
  )
}

export default CreateAccount
