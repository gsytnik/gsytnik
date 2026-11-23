import { useAuth } from '../../auth.tsx'

function EllaHome() {
  const { username, sessionReady } = useAuth()

  if (!sessionReady) {
    return null
  }

  if (!username) {
    return (
      <section className="ella-auth-gate">
        <p>
          Ella requires you to create an account or log in to use the app. Accounts
          are free and no personal data is required.
        </p>
        <p className="ella-auth-gate-actions">
          <a
            href="/login?mode=register&next=/ella/home"
            className="ella-text-link"
          >
            Create account
          </a>
          <span aria-hidden="true"> · </span>
          <a href="/login?next=/ella/home" className="ella-text-link">
            Log in
          </a>
        </p>
      </section>
    )
  }

  return null
}

export default EllaHome
