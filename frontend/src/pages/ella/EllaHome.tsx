import { useAuth } from '../../useAuth.ts'
import EllaRefreshProgress from './EllaRefreshProgress.tsx'
import { EllaSectionCards } from './EllaSectionCards.tsx'
import { useEllaCurriculum } from './useEllaCurriculum.ts'

function EllaHome() {
  const { username, sessionReady } = useAuth()
  const { sections, progressBySlug, introCompleted, error, refreshProgress } =
    useEllaCurriculum({
      enabled: Boolean(sessionReady && username),
    })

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

  if (error) {
    return <p className="form-error">{error}</p>
  }

  if (sections === null) {
    return <p className="ella-section-loading">Loading sections…</p>
  }

  return (
    <section className="ella-home-sections" aria-label="Russian sections">
      <div className="ella-progress-toolbar">
        <EllaRefreshProgress onRefresh={refreshProgress} />
      </div>
      <EllaSectionCards
        sections={sections}
        progressBySlug={progressBySlug}
        introCompleted={introCompleted}
      />
    </section>
  )
}

export default EllaHome
