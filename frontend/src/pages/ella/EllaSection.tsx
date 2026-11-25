import { useState, type ReactNode } from 'react'
import { useAuth } from '../../auth.tsx'
import { goToPath } from '../../navigate.ts'
import EllaRefreshProgress from './EllaRefreshProgress.tsx'
import { EllaSectionCards } from './EllaSectionCards.tsx'
import EllaStudySession from './EllaStudySession.tsx'
import {
  COURSE_INTRO_SLUG,
  SECTION_INTRO_PLACEHOLDER,
  findParentSection,
  isCourseIntroLeaf,
  dueLabel,
  progressLabel,
  sectionPath,
  sectionSlugFromPath,
  setCourseIntroCompleted,
  startSession,
  type SectionProgress,
  type SessionCard,
} from './ellaApi.ts'
import { parseSectionIntro } from './sectionIntro.ts'
import { useEllaCurriculum } from './useEllaCurriculum.ts'

function emptySessionMessage(
  progress: SectionProgress | undefined,
  parentName: string | undefined,
): ReactNode {
  const total = progress?.total ?? 0
  const progressed = progress?.progressed ?? 0
  const due = progress?.due ?? 0
  if (due === 0 && total > 0 && progressed < total && parentName) {
    return (
      <>
        You&apos;ve reached today&apos;s new-card limit for the {parentName}{' '}
        section. Check back later or raise the limit in{' '}
        <a href="/ella/settings" className="ella-text-link">
          Settings
        </a>
        .
      </>
    )
  }
  return 'No cards due right now. Check back later.'
}

function SectionIntroBody({ text }: { text: string }) {
  const parts = parseSectionIntro(text)

  return (
    <div className="ella-section-lobby-intro">
      {parts.map((part, i) => {
        if (part.kind === 'heading') {
          return (
            <h2 key={i} className="ella-section-lobby-intro-heading">
              {part.text}
            </h2>
          )
        }
        if (part.kind === 'rating') {
          return (
            <p key={i} className="ella-section-lobby-intro-rating">
              <span className="ella-section-lobby-intro-term">{part.term}</span>
              {part.body}
            </p>
          )
        }
        return (
          <p key={i} className="ella-section-lobby-intro-p">
            {part.text}
          </p>
        )
      })}
    </div>
  )
}

function EllaSection({ path }: { path: string }) {
  const { username, sessionReady } = useAuth()
  const slug = sectionSlugFromPath(path)
  const { section, sections, progressBySlug, error, refreshProgress } =
    useEllaCurriculum({
      enabled: Boolean(sessionReady && username && slug),
      slug: slug || undefined,
    })
  const [sessionSlug, setSessionSlug] = useState(slug)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState('')
  const [continuing, setContinuing] = useState(false)
  const [continueError, setContinueError] = useState('')
  const [sessionCards, setSessionCards] = useState<SessionCard[] | null>(null)

  // Reset lobby/session UI when the route slug changes (render-time adjust).
  if (sessionSlug !== slug) {
    setSessionSlug(slug)
    setStarting(false)
    setStartError('')
    setContinuing(false)
    setContinueError('')
    setSessionCards(null)
  }

  async function onStartStudying() {
    if (!section) {
      return
    }
    setStartError('')
    setStarting(true)
    try {
      const cards = await startSession(section.id)
      setSessionCards(cards)
      await refreshProgress()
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
  const introText = section.intro?.trim() || SECTION_INTRO_PLACEHOLDER
  const isCourseIntro = section.slug === COURSE_INTRO_SLUG
  const introLeaf = isCourseIntroLeaf(section.slug)

  if (children.length > 0) {
    return (
      <section className="ella-section-page ella-section-lobby" aria-label={section.name}>
        <header className="ella-section-lobby-header">
          <div className="ella-section-lobby-title-row">
            <h1>{section.name}</h1>
            {!isCourseIntro ? (
              <EllaRefreshProgress onRefresh={refreshProgress} />
            ) : null}
          </div>
        </header>
        {section.intro?.trim() ? <SectionIntroBody text={introText} /> : null}
        <EllaSectionCards sections={children} progressBySlug={progressBySlug} />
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
        ) : null}
      </section>
    )
  }

  const progress = progressBySlug[section.slug]
  const parent =
    sections && slug ? findParentSection(sections, slug) : null

  if (!introLeaf && sessionCards && sessionCards.length > 0) {
    return (
      <EllaStudySession
        sectionName={section.name}
        cards={sessionCards}
        onExit={() => setSessionCards(null)}
      />
    )
  }

  return (
    <section className="ella-section-page ella-section-lobby" aria-label={section.name}>
      <header className="ella-section-lobby-header">
        <div className="ella-section-lobby-title-row">
          <h1>{section.name}</h1>
          {!introLeaf ? (
            <EllaRefreshProgress onRefresh={refreshProgress} />
          ) : null}
        </div>
        {!introLeaf ? (
          <p className="ella-section-lobby-progress">
            <span>{progressLabel(progress)}</span>
            <span
              className="ella-section-lobby-due"
              data-has-due={(progress?.due ?? 0) > 0 ? 'true' : undefined}
            >
              {dueLabel(progress)}
            </span>
          </p>
        ) : null}
      </header>

      <SectionIntroBody text={introText} />

      {introLeaf ? (
        <button
          type="button"
          className="ella-section-start"
          onClick={() => goToPath(sectionPath(COURSE_INTRO_SLUG))}
        >
          Back to Course Intro
        </button>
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
          {sessionCards && sessionCards.length === 0 ? (
            <p className="ella-section-lobby-session">
              {emptySessionMessage(progress, parent?.name)}
            </p>
          ) : null}
        </>
      )}
    </section>
  )
}

export default EllaSection
