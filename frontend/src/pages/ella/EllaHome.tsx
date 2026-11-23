import { useEffect, useState } from 'react'
import { useAuth } from '../../auth.tsx'
import { EllaSectionCards } from './EllaSectionCards.tsx'
import {
  getCachedProgressSummary,
  getCachedSections,
  getProgressSummary,
  getSections,
  type EllaSection,
  type SectionProgress,
} from './ellaApi.ts'

function EllaHome() {
  const { username, sessionReady } = useAuth()
  const [sections, setSections] = useState<EllaSection[] | null>(
    () => getCachedSections(),
  )
  const [progressBySlug, setProgressBySlug] = useState<Record<string, SectionProgress>>(
    () => getCachedProgressSummary()?.summary ?? {},
  )
  const [introCompleted, setIntroCompleted] = useState(
    () => getCachedProgressSummary()?.introCompleted ?? false,
  )
  const [error, setError] = useState('')

  useEffect(() => {
    if (!sessionReady || !username) {
      return
    }

    let cancelled = false

    async function load() {
      setError('')
      try {
        const tree = await getSections()
        if (!cancelled) {
          setSections(tree)
        }
      } catch {
        if (!cancelled) {
          setError('Could not load sections.')
          setSections([])
        }
        return
      }

      try {
        const progress = await getProgressSummary()
        if (!cancelled) {
          setProgressBySlug(progress.summary)
          setIntroCompleted(progress.introCompleted)
        }
      } catch {
        // Sections can render without progress counts.
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [sessionReady, username])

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
      <EllaSectionCards
        sections={sections}
        progressBySlug={progressBySlug}
        introCompleted={introCompleted}
      />
    </section>
  )
}

export default EllaHome
