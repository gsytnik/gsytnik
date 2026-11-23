import { useAuth } from '../../auth.tsx'

function EllaSettings() {
  const { username, sessionReady } = useAuth()

  if (!sessionReady) {
    return null
  }

  if (!username) {
    return (
      <p>
        <a href="/login?next=/ella/settings" className="ella-text-link">
          Log in
        </a>{' '}
        to manage Ella settings.
      </p>
    )
  }

  return (
    <header className="ella-settings-header">
      <h1>Settings</h1>
      <p className="ella-settings-user">
        Logged in as <strong>{username}</strong>
      </p>
    </header>
  )
}

export default EllaSettings
