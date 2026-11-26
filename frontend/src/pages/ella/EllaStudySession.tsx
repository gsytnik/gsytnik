import { useEffect, useState } from 'react'
import StudyCard from './StudyCard.tsx'
import {
  prefetchAudio,
  setSpeakPlaybackRate,
} from './speakableAudio.ts'
import { gradeCard, type SessionCard, type StudyRating } from './ellaApi.ts'
import { cardSpeakPhrases } from './studyCardModel.ts'

const PREFETCH_AHEAD = 3

const SPEED_NORMAL = 1
const SPEED_SLOW = 0.75

type EllaStudySessionProps = {
  sectionName: string
  cards: SessionCard[]
  onExit: () => void
}

function EllaStudySession({ sectionName, cards, onExit }: EllaStudySessionProps) {
  const total = cards.length
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [selectedRating, setSelectedRating] = useState<StudyRating | null>(null)
  const [ratingBusy, setRatingBusy] = useState(false)
  const [gradeError, setGradeError] = useState('')
  const [finished, setFinished] = useState(false)
  const [playbackRate, setPlaybackRate] = useState(SPEED_NORMAL)

  // Rolling window: current card + next two. Cache makes overlaps cheap.
  useEffect(() => {
    if (finished || total === 0) {
      return
    }
    const window = cards.slice(index, index + PREFETCH_AHEAD)
    const phrases = window.flatMap(cardSpeakPhrases)
    void prefetchAudio(phrases).catch(() => {
      // Prefetch is best-effort; taps still resolve on demand.
    })
  }, [cards, index, finished, total])

  // Session-only rate: apply while mounted, restore 1× on leave.
  useEffect(() => {
    setSpeakPlaybackRate(playbackRate)
    return () => {
      setSpeakPlaybackRate(SPEED_NORMAL)
    }
  }, [playbackRate])

  if (total === 0) {
    return null
  }

  const speedToggle = (
    <div className="ella-study-speed">
      <span className="ella-study-speed-label" id="ella-study-speed-label">
        Audio Speed
      </span>
      <div
        className="ella-study-speed-toggle"
        role="group"
        aria-labelledby="ella-study-speed-label"
      >
        <button
          type="button"
          className="ella-study-speed-option"
          aria-pressed={playbackRate === SPEED_SLOW}
          onClick={() => setPlaybackRate(SPEED_SLOW)}
        >
          ×0.75
        </button>
        <button
          type="button"
          className="ella-study-speed-option"
          aria-pressed={playbackRate === SPEED_NORMAL}
          onClick={() => setPlaybackRate(SPEED_NORMAL)}
        >
          ×1
        </button>
      </div>
    </div>
  )

  if (finished) {
    return (
      <section className="ella-study-session" aria-label={`${sectionName} study session`}>
        <header className="ella-study-session-header">
          <div className="ella-study-session-heading">
            <div className="ella-study-session-titles">
              <h1>{sectionName}</h1>
              <p className="ella-study-session-progress">
                {total}/{total}
              </p>
            </div>
            {speedToggle}
          </div>
        </header>
        <p className="ella-study-session-done">Session complete.</p>
        <button type="button" className="ella-section-start" onClick={onExit}>
          Back to section
        </button>
      </section>
    )
  }

  const card = cards[index]
  const done = index
  // Grade first so FSRS updates; Next is when the learner is done reviewing the face.
  const canNext = revealed && selectedRating != null && !ratingBusy

  async function onRate(rating: StudyRating) {
    if (selectedRating != null || ratingBusy) {
      return
    }
    // Select immediately so only the other grades mute (no all-mute flash).
    setSelectedRating(rating)
    setGradeError('')
    setRatingBusy(true)
    try {
      await gradeCard(card.id, rating)
    } catch {
      setSelectedRating(null)
      setGradeError('Could not save grade. Try again.')
    } finally {
      setRatingBusy(false)
    }
  }

  function onNext() {
    if (!canNext) {
      return
    }
    if (index + 1 >= total) {
      setFinished(true)
      return
    }
    setIndex((i) => i + 1)
    setRevealed(false)
    setSelectedRating(null)
    setGradeError('')
  }

  return (
    <section className="ella-study-session" aria-label={`${sectionName} study session`}>
      <header className="ella-study-session-header">
        <div className="ella-study-session-heading">
          <div className="ella-study-session-titles">
            <h1>{sectionName}</h1>
            <p className="ella-study-session-progress">
              {done}/{total}
            </p>
          </div>
          {speedToggle}
        </div>
      </header>

      <StudyCard
        key={card.id}
        card={card}
        revealed={revealed}
        onReveal={() => setRevealed(true)}
        onRate={(rating) => void onRate(rating)}
        selectedRating={selectedRating}
        ratingBusy={ratingBusy}
      />

      {gradeError ? <p className="form-error">{gradeError}</p> : null}

      <button
        type="button"
        className="ella-section-start"
        onClick={onNext}
        disabled={!canNext}
      >
        Next
      </button>
    </section>
  )
}

export default EllaStudySession
