import { useState, type ReactNode } from 'react'
import { useAuth } from '../../useAuth.ts'
import { goToPath } from '../../navigate.ts'
import EllaRefreshProgress from './EllaRefreshProgress.tsx'
import { EllaSectionCards } from './EllaSectionCards.tsx'
import EllaStudySession from './EllaStudySession.tsx'
import {
  COURSE_INTRO_SLUG,
  INFLECTION_CONTENT_NOTICE,
  SECTION_INTRO_PLACEHOLDER,
  findParentSection,
  isCourseIntroLeaf,
  isInflectionSection,
  dueLabel,
  progressLabel,
  sectionPath,
  sectionSlugFromPath,
  setCourseIntroCompleted,
  startSession,
  type SectionProgress,
  type SessionCard,
} from './ellaApi.ts'
import { IDLE_ASYNC_ACTION } from './asyncAction.ts'
import { ensurePwaFresh } from './pwaUpdate.ts'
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
  const [start, setStart] = useState(IDLE_ASYNC_ACTION)
  const [continueIntro, setContinueIntro] = useState(IDLE_ASYNC_ACTION)
  const [sessionCards, setSessionCards] = useState<SessionCard[] | null>(null)

  // Reset lobby/session UI when the route slug changes (render-time adjust).
  if (sessionSlug !== slug) {
    setSessionSlug(slug)
    setStart(IDLE_ASYNC_ACTION)
    setContinueIntro(IDLE_ASYNC_ACTION)
    setSessionCards(null)
  }

  async function onStartStudying() {
    if (!section) {
      return
    }
    setStart({ busy: true, error: '' })
    try {
      const fresh = await ensurePwaFresh()
      if (!fresh) {
        setStart(IDLE_ASYNC_ACTION)
        return
      }
      const cards = await startSession(section.id)
      setSessionCards(cards)
      await refreshProgress()
      setStart(IDLE_ASYNC_ACTION)
    } catch {
      setStart({ busy: false, error: 'Could not start a study session.' })
    }
  }

  async function onContinueIntro() {
    setContinueIntro({ busy: true, error: '' })
    try {
      await setCourseIntroCompleted(true)
      goToPath('/ella/home')
      setContinueIntro(IDLE_ASYNC_ACTION)
    } catch {
      setContinueIntro({ busy: false, error: 'Could not save intro progress.' })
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
  const showInflectionNotice = isInflectionSection(section.slug)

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
        {showInflectionNotice ? (
          <p className="ella-section-content-notice" role="note">
            {INFLECTION_CONTENT_NOTICE}
          </p>
        ) : null}
        {section.intro?.trim() ? <SectionIntroBody text={introText} /> : null}
        <EllaSectionCards sections={children} progressBySlug={progressBySlug} />
        {isCourseIntro ? (
          <>
            <button
              type="button"
              className="ella-section-start"
              onClick={() => void onContinueIntro()}
              disabled={continueIntro.busy}
            >
              {continueIntro.busy ? 'Saving…' : 'Continue'}
            </button>
            {continueIntro.error ? (
              <p className="form-error">{continueIntro.error}</p>
            ) : null}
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

      {showInflectionNotice ? (
        <p className="ella-section-content-notice" role="note">
          {INFLECTION_CONTENT_NOTICE}
        </p>
      ) : null}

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
            disabled={start.busy}
          >
            {start.busy ? 'Starting…' : 'Start Studying'}
          </button>
          {start.error ? <p className="form-error">{start.error}</p> : null}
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
