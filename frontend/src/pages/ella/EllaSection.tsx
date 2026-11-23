import { useEffect, useState } from 'react'
import { useAuth } from '../../auth.tsx'
import { goToPath } from '../../navigate.ts'
import { EllaSectionCards } from './EllaSectionCards.tsx'
import {
  COURSE_INTRO_SLUG,
  SECTION_INTRO_PLACEHOLDER,
  clearEllaDataCache,
  findSectionBySlug,
  getCachedProgressSummary,
  getCachedSections,
  getProgressSummary,
  getSections,
  sectionPath,
  sectionSlugFromPath,
  setCourseIntroCompleted,
  startSession,
  type EllaSection as SectionNode,
  type SectionProgress,
  type SessionCard,
} from './ellaApi.ts'

function progressLabel(progress: SectionProgress | undefined): string {
  if (!progress || progress.total <= 0) {
    return '0 / 0'
  }
  return `${progress.progressed} / ${progress.total}`
}

/** Split seeded intro plain text into readable blocks (headings / ratings / paragraphs). */
function SectionIntroBody({ text }: { text: string }) {
  const blocks = text
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean)

  return (
    <div className="ella-section-lobby-intro">
      {blocks.map((block, i) => {
        if (/^[A-Za-z][A-Za-z0-9 &/-]{0,40}:$/.test(block)) {
          return (
            <h2 key={i} className="ella-section-lobby-intro-heading">
              {block.slice(0, -1)}
            </h2>
          )
        }
        const rating = block.match(/^(Again|Hard|Good|Easy):\s*([\s\S]+)$/i)
        if (rating) {
          return (
            <p key={i} className="ella-section-lobby-intro-rating">
              <span className="ella-section-lobby-intro-term">{rating[1]}</span>
              {rating[2].trim()}
            </p>
          )
        }
        return (
          <p key={i} className="ella-section-lobby-intro-p">
            {block}
          </p>
        )
      })}
    </div>
  )
}

function EllaSection({ path }: { path: string }) {
  const { username, sessionReady } = useAuth()
  const slug = sectionSlugFromPath(path)
  const [section, setSection] = useState<SectionNode | null | undefined>(() => {
    const cached = getCachedSections()
    if (!cached || !slug) {
      return undefined
    }
    return findSectionBySlug(cached, slug)
  })
  const [progressBySlug, setProgressBySlug] = useState<Record<string, SectionProgress>>(
    () => getCachedProgressSummary()?.summary ?? {},
  )
  const [error, setError] = useState('')
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState('')
  const [continuing, setContinuing] = useState(false)
  const [continueError, setContinueError] = useState('')
  const [sessionCards, setSessionCards] = useState<SessionCard[] | null>(null)

  useEffect(() => {
    if (!sessionReady || !username || !slug) {
      return
    }

    let cancelled = false

    async function load() {
      setError('')
      setSessionCards(null)
      setStartError('')
      setContinueError('')
      try {
        const cached = getCachedSections()
        if (cached && !findSectionBySlug(cached, slug)) {
          clearEllaDataCache()
        }
        const tree = await getSections()
        if (cancelled) {
          return
        }
        setSection(findSectionBySlug(tree, slug))
      } catch {
        if (!cancelled) {
          setError('Could not load this section.')
          setSection(null)
        }
        return
      }

      try {
        const progress = await getProgressSummary()
        if (!cancelled) {
          setProgressBySlug(progress.summary)
        }
      } catch {
        // Section chrome can render without progress.
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [sessionReady, username, slug])

  async function onStartStudying() {
    if (!section) {
      return
    }
    setStartError('')
    setStarting(true)
    try {
      const cards = await startSession(section.id)
      setSessionCards(cards)
      try {
        const progress = await getProgressSummary()
        setProgressBySlug(progress.summary)
      } catch {
        // Progress refresh is best-effort after start.
      }
    } catch {
      setStartError('Could not start a study session.')
    } finally {
      setStarting(false)
    }
  }

  async function onContinueIntro() {
    setContinueError('')
    setContinuing(true)
    try {
      await setCourseIntroCompleted(true)
      goToPath('/ella/home')
    } catch {
      setContinueError('Could not save intro progress.')
    } finally {
      setContinuing(false)
    }
  }

  if (!sessionReady) {
    return null
  }

  if (!username) {
    return (
      <p>
        <a
          href={`/login?next=${encodeURIComponent(sectionPath(slug) || path)}`}
          className="ella-text-link"
        >
          Log in
        </a>{' '}
        to view this section.
      </p>
    )
  }

  if (!slug) {
    return <p className="form-error">Missing section.</p>
  }

  if (error) {
    return <p className="form-error">{error}</p>
  }

  if (section === undefined) {
    return <p className="ella-section-loading">Loading…</p>
  }

  if (section === null) {
    return <p className="form-error">Section not found.</p>
  }

  const children = section.children ?? []
  if (children.length > 0) {
    return (
      <section className="ella-section-page" aria-label={section.name}>
        <h1>{section.name}</h1>
        <EllaSectionCards sections={children} progressBySlug={progressBySlug} />
      </section>
    )
  }

  const progress = progressBySlug[section.slug]
  const isCourseIntro = section.slug === COURSE_INTRO_SLUG
  const introText = section.intro?.trim() || SECTION_INTRO_PLACEHOLDER

  return (
    <section className="ella-section-page ella-section-lobby" aria-label={section.name}>
      <header className="ella-section-lobby-header">
        <h1>{section.name}</h1>
        {!isCourseIntro ? (
          <p className="ella-section-lobby-progress">{progressLabel(progress)}</p>
        ) : null}
      </header>

      <SectionIntroBody text={introText} />

      {isCourseIntro ? (
        <>
          <button
            type="button"
            className="ella-section-start"
            onClick={() => void onContinueIntro()}
            disabled={continuing}
          >
            {continuing ? 'Saving…' : 'Continue'}
          </button>
          {continueError ? <p className="form-error">{continueError}</p> : null}
        </>
      ) : (
        <>
          <button
            type="button"
            className="ella-section-start"
            onClick={() => void onStartStudying()}
            disabled={starting}
          >
            {starting ? 'Starting…' : 'Start Studying'}
          </button>
          {startError ? <p className="form-error">{startError}</p> : null}
          {sessionCards ? (
            <p className="ella-section-lobby-session">
              {sessionCards.length === 0
                ? 'No cards due right now. Check back later or raise your daily limits in Settings.'
                : `Session ready: ${sessionCards.length} card${sessionCards.length === 1 ? '' : 's'}. Study UI comes next.`}
            </p>
          ) : null}
        </>
      )}
    </section>
  )
}

export default EllaSection
