import { useEffect, useState, type FormEvent } from 'react'
import { apiFetch } from '../../api.ts'
import { useAuth } from '../../useAuth.ts'
import { goToPath } from '../../navigate.ts'
import { IDLE_ASYNC_ACTION } from './asyncAction.ts'
import {
  clearEllaDataCache,
  getSettings,
  putSettings,
  type EllaSettings as SettingsValues,
} from './ellaApi.ts'

function EllaSettings() {
  const { username, sessionReady, setUsername } = useAuth()
  const [settings, setSettings] = useState<SettingsValues | null>(null)
  const [loadError, setLoadError] = useState('')
  const [save, setSave] = useState(IDLE_ASYNC_ACTION)
  const [saveNotice, setSaveNotice] = useState('')
  const [logout, setLogout] = useState(IDLE_ASYNC_ACTION)

  useEffect(() => {
    if (!sessionReady || !username) {
      return
    }

    let cancelled = false

    async function load() {
      setLoadError('')
      try {
        const next = await getSettings()
        if (!cancelled) {
          setSettings(next)
        }
      } catch {
        if (!cancelled) {
          setLoadError('Could not load settings.')
          setSettings(null)
        }
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [sessionReady, username])

  async function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!settings) {
      return
    }

    setSaveNotice('')
    setSave({ busy: true, error: '' })
    try {
      const saved = await putSettings(settings)
      setSettings(saved)
      setSaveNotice('Saved.')
      setSave(IDLE_ASYNC_ACTION)
    } catch {
      setSave({ busy: false, error: 'Could not save settings.' })
    }
  }

  async function onLogout() {
    setLogout({ busy: true, error: '' })
    try {
      const response = await apiFetch('/logout', { method: 'POST' })
      if (!response.ok) {
        setLogout({ busy: false, error: 'Could not log out.' })
        return
      }
      setUsername(null)
      setSettings(null)
      clearEllaDataCache()
      goToPath('/ella/home')
      setLogout(IDLE_ASYNC_ACTION)
    } catch {
      setLogout({ busy: false, error: 'Could not reach the server.' })
    }
  }

  if (!sessionReady) {
    return null
  }

  if (!username) {
    return (
      <section className="ella-settings-page">
        <header className="ella-settings-header">
          <h1>Settings</h1>
          <p className="ella-settings-user">Sign in to view and change Ella settings.</p>
        </header>
        <p className="ella-auth-gate-actions">
          <a
            href="/login?mode=register&next=/ella/settings"
            className="ella-text-link"
          >
            Create account
          </a>
          <span aria-hidden="true"> · </span>
          <a href="/login?next=/ella/settings" className="ella-text-link">
            Log in
          </a>
        </p>
      </section>
    )
  }

  return (
    <section className="ella-settings-page">
      <header className="ella-settings-header">
        <h1>Settings</h1>
        <p className="ella-settings-user">
          Logged in as <strong>{username}</strong>
        </p>
        <button
          type="button"
          className="ella-text-link ella-settings-logout"
          onClick={() => void onLogout()}
          disabled={logout.busy}
        >
          {logout.busy ? 'Logging out…' : 'Log out'}
        </button>
        {logout.error ? <p className="form-error">{logout.error}</p> : null}
      </header>

      {loadError ? <p className="form-error">{loadError}</p> : null}

      {settings ? (
        <form className="auth-form ella-settings-form" onSubmit={(event) => void onSave(event)}>
          <fieldset className="ella-settings-group">
            <legend>Cards per day</legend>
            <div className="ella-settings-group-body">
              <label>
                Words
                <input
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={settings.wordCardsDaily}
                  onChange={(event) =>
                    setSettings({
                      ...settings,
                      wordCardsDaily: Number(event.target.value),
                    })
                  }
                />
              </label>
              <label>
                Composition
                <input
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={settings.compositionCardsDaily}
                  onChange={(event) =>
                    setSettings({
                      ...settings,
                      compositionCardsDaily: Number(event.target.value),
                    })
                  }
                />
              </label>
              <label>
                Inflection
                <input
                  type="number"
                  min={0}
                  step={1}
                  inputMode="numeric"
                  value={settings.inflectionCardsDaily}
                  onChange={(event) =>
                    setSettings({
                      ...settings,
                      inflectionCardsDaily: Number(event.target.value),
                    })
                  }
                />
              </label>
            </div>
          </fieldset>
          <fieldset className="ella-settings-group">
            <legend>Voice</legend>
            <div className="ella-settings-group-body">
              <select
                className="ella-settings-voice"
                aria-label="Voice"
                value={settings.voice}
                onChange={(event) =>
                  setSettings({
                    ...settings,
                    voice: event.target.value === 'female' ? 'female' : 'male',
                  })
                }
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
              </select>
            </div>
          </fieldset>
          <button type="submit" disabled={save.busy}>
            {save.busy ? 'Saving…' : 'Save settings'}
          </button>
          {saveNotice ? <p className="ella-settings-notice">{saveNotice}</p> : null}
          {save.error ? <p className="form-error">{save.error}</p> : null}
        </form>
      ) : !loadError ? (
        <p className="ella-section-loading">Loading settings…</p>
      ) : null}
    </section>
  )
}

export default EllaSettings
