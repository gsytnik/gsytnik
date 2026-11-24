import type { ReactNode } from 'react'
import CardFlagControl from './CardFlagControl.tsx'
import SpeakableText from './SpeakableText.tsx'
import type { SessionCard, StudyRating } from './ellaApi.ts'
import {
  PRESENT_PRONOUNS,
  exampleLemmas,
  formSpeakPhrases,
  isAlphabetCard,
  isRootCard,
  lemmaSpeakText,
  verbForms,
} from './studyCardModel.ts'

export type { StudyRating }

const RATINGS: { id: StudyRating; label: string }[] = [
  { id: 'again', label: 'Again' },
  { id: 'hard', label: 'Hard' },
  { id: 'good', label: 'Good' },
  { id: 'easy', label: 'Easy' },
]

type StudyCardProps = {
  card: SessionCard
  revealed: boolean
  onReveal: () => void
  onRate?: (rating: StudyRating) => void
  /** Hide rating row (rare). Session keeps ratings and uses Next outside. */
  showRatings?: boolean
  /** After a successful grade; locks further rating clicks. */
  selectedRating?: StudyRating | null
  ratingBusy?: boolean
}

function AlphabetSpeakFace({
  card,
  className,
}: {
  card: SessionCard
  className?: string
}) {
  const speakText = card.mainTts?.trim() || ''
  return (
    <SpeakableText
      className={className}
      speakText={speakText}
      iconAlwaysVisible
    >
      Speak
    </SpeakableText>
  )
}

function StudyCard({
  card,
  revealed,
  onReveal,
  onRate,
  showRatings = true,
  selectedRating = null,
  ratingBusy = false,
}: StudyCardProps) {
  const alphabet = isAlphabetCard(card)
  const root = isRootCard(card)
  const ttsToLetter = card.direction === 'tts_to_letter'
  const enToRu = card.direction.startsWith('en')
  const exampleWords = exampleLemmas(card)
  const exampleSep = card.example?.includes(' vs ') ? ' vs ' : ', '
  const exampleVisible =
    (exampleWords.length > 0 || Boolean(card.example)) &&
    (revealed || !card.exampleRevealOnly)
  // assistEn is an English-side hint; keep it off ru→en fronts.
  const showAssist = Boolean(card.assistEn) && !revealed && enToRu
  // Skip gloss when it repeats the answer or the EN prompt already shown.
  const glossNorm = card.gloss?.trim().toLowerCase() ?? ''
  const showGloss =
    !alphabet &&
    glossNorm !== '' &&
    glossNorm !== card.back.trim().toLowerCase() &&
    glossNorm !== card.front.trim().toLowerCase()
  // en→ru: keep RU sentence off the EN prompt; show it only after reveal.
  const showSentence = Boolean(card.sentence) && (!enToRu || revealed)
  // EN gloss of the example sentence — after reveal on both directions.
  const showSentenceEn = Boolean(card.sentenceEn) && revealed
  const forms = alphabet ? [] : verbForms(card)
  const lemmaRu = enToRu ? card.back : card.front

  let frontFace: ReactNode
  if (alphabet && ttsToLetter) {
    frontFace = (
      <AlphabetSpeakFace card={card} className="ella-study-card-front-speak" />
    )
  } else if (alphabet || root || enToRu) {
    // Root faces are morpheme spellings (ста/сто), not speakable lemmas.
    frontFace = card.front
  } else {
    frontFace = (
      <SpeakableText
        className="ella-study-card-front-speak"
        speakText={lemmaSpeakText(card, card.front)}
      >
        {card.front}
      </SpeakableText>
    )
  }

  let answerFace: ReactNode
  if (alphabet && ttsToLetter) {
    answerFace = card.back
  } else if (alphabet) {
    answerFace = <AlphabetSpeakFace card={card} />
  } else if (enToRu) {
    answerFace = (
      <SpeakableText speakText={lemmaSpeakText(card, lemmaRu)}>
        {card.back}
      </SpeakableText>
    )
  } else {
    answerFace = card.back
  }

  return (
    <article className="ella-study-card" aria-label="Study card">
      <CardFlagControl cardId={card.id} />
      <p className="ella-study-card-front">{frontFace}</p>

      {showSentence ? (
        <p className="ella-study-card-sentence">
          <SpeakableText speakText={card.sentence}>{card.sentence}</SpeakableText>
        </p>
      ) : null}
      {showSentenceEn ? (
        <p className="ella-study-card-sentence-en">{card.sentenceEn}</p>
      ) : null}
      {showAssist ? (
        <p className="ella-study-card-assist">{card.assistEn}</p>
      ) : null}

      {revealed ? (
        <div className="ella-study-card-back">
          <p className="ella-study-card-answer">{answerFace}</p>
          {showGloss ? <p className="ella-study-card-gloss">{card.gloss}</p> : null}
          {forms.length > 0 ? (
            <div className="ella-study-card-forms-block">
              <p className="ella-study-card-forms-heading">Present forms</p>
              <ul className="ella-study-card-forms" aria-label="Present forms">
                {forms.map((form, i) => (
                  <li key={`${PRESENT_PRONOUNS[i] ?? i}-${form}`}>
                    <SpeakableText
                      className="ella-study-card-form-row"
                      speakTexts={formSpeakPhrases(form, i)}
                      showIcon={false}
                    >
                      <span className="ella-study-card-form-pronoun">
                        {PRESENT_PRONOUNS[i] ?? ''}
                      </span>
                      <span className="ella-study-card-form-word">{form}</span>
                    </SpeakableText>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      {exampleVisible ? (
        <p className="ella-study-card-example">
          {exampleWords.length > 0 ? (
            <>
              <SpeakableText
                className="ella-study-card-example-lead"
                speakTexts={exampleWords}
                iconAlwaysVisible
              >
                {null}
              </SpeakableText>
              {exampleWords.map((lemma, i) => (
                <span key={`${i}-${lemma}`}>
                  {i > 0 ? <span aria-hidden="true">{exampleSep}</span> : null}
                  <SpeakableText
                    className="ella-study-card-example-word"
                    speakText={lemma}
                    showIcon={false}
                  >
                    {lemma}
                  </SpeakableText>
                </span>
              ))}
            </>
          ) : (
            card.example
          )}
        </p>
      ) : null}

      {!revealed ? (
        <button type="button" className="ella-study-card-reveal" onClick={onReveal}>
          Show answer
        </button>
      ) : showRatings ? (
        <div className="ella-study-card-ratings" role="group" aria-label="Rate card">
          {RATINGS.map((r) => {
            const selected = selectedRating === r.id
            return (
              <button
                key={r.id}
                type="button"
                className={`ella-study-card-rating ella-study-card-rating-${r.id}`}
                onClick={() => onRate?.(r.id)}
                disabled={ratingBusy || selectedRating != null}
                aria-pressed={selected}
                data-selected={selected ? 'true' : undefined}
              >
                {r.label}
              </button>
            )
          })}
        </div>
      ) : null}
    </article>
  )
}

export default StudyCard
