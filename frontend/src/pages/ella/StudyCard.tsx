import type { ReactNode } from 'react'
import CardFlagControl from './CardFlagControl.tsx'
import SpeakableText from './SpeakableText.tsx'
import type { SessionCard, StudyRating } from './ellaApi.ts'
import type { FormRowLabel } from './studyCardModel.ts'
import {
  exampleForms,
  exampleLemmas,
  faceLines,
  formRowLabels,
  formRowSpeakPhrases,
  isAlphabetCard,
  isApplicationCard,
  isRootCard,
  isRuleCard,
  applicationAnswerSpeakText,
  lemmaSpeakText,
  showSentenceEnWithFront,
  showSentenceWithFront,
  showStudyAssist,
  splitRuleFront,
  stripStemCutMarks,
} from './studyCardModel.ts'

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

function RuleFaceLinesBlock({
  lines,
  revealed,
}: {
  lines: { ru: string; en?: string }[]
  revealed: boolean
}) {
  if (lines.length === 0) {
    return null
  }
  return (
    <ul className="ella-study-card-face-lines" aria-label="Rule points">
      {lines.map((line, i) => (
        <li key={`${i}-${line.ru}`}>
          <SpeakableText
            className="ella-study-card-face-line-ru"
            speakText={stripStemCutMarks(line.ru)}
            showIcon={false}
          >
            {line.ru}
          </SpeakableText>
          {revealed && line.en ? (
            <span className="ella-study-card-face-line-en">{line.en}</span>
          ) : null}
        </li>
      ))}
    </ul>
  )
}

function ExampleFormsBlock({
  card,
  forms,
  labels,
}: {
  card: SessionCard
  forms: string[]
  labels: readonly FormRowLabel[]
}) {
  if (forms.length === 0) {
    return null
  }
  const longLabels = labels.some((l) => l.ru.length > 6 || l.en)
  return (
    <div className="ella-study-card-forms-block">
      <p className="ella-study-card-forms-heading">Example forms</p>
      <ul
        className={[
          'ella-study-card-forms',
          `ella-study-card-forms--${forms.length}`,
          longLabels ? 'ella-study-card-forms--wide-labels' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label="Example forms"
      >
        {forms.map((form, i) => {
          const label = labels[i] ?? { ru: '' }
          const speakTexts = formRowSpeakPhrases(card, form, label)
          const row = (
            <>
              <span className="ella-study-card-form-label">
                <span className="ella-study-card-form-pronoun">{label.ru}</span>
                {label.en ? (
                  <span className="ella-study-card-form-label-en">{label.en}</span>
                ) : null}
              </span>
              <span className="ella-study-card-form-word">{form}</span>
            </>
          )
          return (
            <li key={`${label.ru || i}-${form}-${i}`}>
              {speakTexts.length > 0 ? (
                <SpeakableText
                  className="ella-study-card-form-row"
                  speakTexts={speakTexts}
                  showIcon={false}
                >
                  {row}
                </SpeakableText>
              ) : (
                <span className="ella-study-card-form-row">{row}</span>
              )}
            </li>
          )
        })}
      </ul>
    </div>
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
  const rule = isRuleCard(card)
  const application = isApplicationCard(card)
  const ttsToLetter = card.direction === 'tts_to_letter'
  const enToRu = card.direction.startsWith('en')
  const ruleFront = rule ? splitRuleFront(card.front) : null
  const frontLemma = ruleFront?.lemma ?? card.front
  const ruleCue = ruleFront?.cue ?? null
  const exampleWords = exampleLemmas(card)
  const exampleSep = card.example?.includes(' vs ') ? ' vs ' : ', '
  const exampleVisible =
    (exampleWords.length > 0 || Boolean(card.example)) &&
    (revealed || !card.exampleRevealOnly)
  const showAssist = showStudyAssist(card, revealed)
  // Skip gloss when it repeats the answer or the EN prompt already shown.
  const glossNorm = card.gloss?.trim().toLowerCase() ?? ''
  const showGloss =
    !alphabet &&
    glossNorm !== '' &&
    glossNorm !== card.back.trim().toLowerCase() &&
    glossNorm !== card.front.trim().toLowerCase()
  // Example sentences + forms stay on the RU side for both directions.
  // en→ru: RU side = revealed back. ru→en: RU side = front (forms after reveal).
  const sentenceWithFront = showSentenceWithFront(card, revealed)
  const sentenceEnWithFront = showSentenceEnWithFront(card, revealed)
  const showSentenceInBack = Boolean(card.sentence) && enToRu && revealed
  const showSentenceEnInBack = Boolean(card.sentenceEn) && enToRu && revealed
  const forms = alphabet ? [] : exampleForms(card)
  const formLabels = formRowLabels(card, forms)
  const ruleFaceLines = rule ? faceLines(card) : []
  const showForms = forms.length > 0 && revealed
  const formsWithFront = showForms && !enToRu
  const formsInBack = showForms && enToRu

  let frontFace: ReactNode
  if (alphabet && ttsToLetter) {
    frontFace = (
      <AlphabetSpeakFace card={card} className="ella-study-card-front-speak" />
    )
  } else if (alphabet || root || enToRu || application) {
    // Application cues (мать + родительный) and roots are not spoken as one clip.
    frontFace = card.front
  } else {
    frontFace = (
      <SpeakableText
        className="ella-study-card-front-speak"
        speakText={lemmaSpeakText(card, frontLemma)}
      >
        {frontLemma}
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
      <SpeakableText speakText={lemmaSpeakText(card, card.back)}>
        {card.back}
      </SpeakableText>
    )
  } else if (application) {
    // Prefer sentence audio — bare forms like матери are often misread alone.
    answerFace = (
      <SpeakableText speakText={applicationAnswerSpeakText(card)}>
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

      {sentenceWithFront ? (
        <p className="ella-study-card-sentence">
          <SpeakableText speakText={stripStemCutMarks(card.sentence ?? '')}>
            {card.sentence}
          </SpeakableText>
        </p>
      ) : null}
      {sentenceEnWithFront || formsWithFront ? (
        <div className="ella-study-card-ru-extras">
          {sentenceEnWithFront ? (
            <p className="ella-study-card-sentence-en">{card.sentenceEn}</p>
          ) : null}
          {formsWithFront ? (
            <ExampleFormsBlock card={card} forms={forms} labels={formLabels} />
          ) : null}
        </div>
      ) : null}
      {ruleCue ? (
        <p className="ella-study-card-assist">{ruleCue}</p>
      ) : null}
      {showAssist ? (
        <p className="ella-study-card-assist">{card.assistEn}</p>
      ) : null}
      {ruleFaceLines.length > 0 ? (
        <RuleFaceLinesBlock lines={ruleFaceLines} revealed={revealed} />
      ) : null}

      {revealed ? (
        <div className="ella-study-card-back">
          <p className="ella-study-card-answer">{answerFace}</p>
          {showGloss ? <p className="ella-study-card-gloss">{card.gloss}</p> : null}
          {showSentenceInBack || showSentenceEnInBack ? (
            <div className="ella-study-card-sentence-block">
              {showSentenceInBack ? (
                <p className="ella-study-card-sentence">
                  <SpeakableText speakText={stripStemCutMarks(card.sentence ?? '')}>
                    {card.sentence}
                  </SpeakableText>
                </p>
              ) : null}
              {showSentenceEnInBack ? (
                <p className="ella-study-card-sentence-en">{card.sentenceEn}</p>
              ) : null}
            </div>
          ) : null}
          {formsInBack ? (
            <ExampleFormsBlock card={card} forms={forms} labels={formLabels} />
          ) : null}
        </div>
      ) : null}

      {exampleVisible ? (
        <p className="ella-study-card-example">
          {exampleWords.length > 0 ? (
            <>
              <SpeakableText
                className="ella-study-card-example-lead"
                speakTexts={exampleWords.map((w) => stripStemCutMarks(w))}
                iconAlwaysVisible
              >
                {null}
              </SpeakableText>
              {exampleWords.map((lemma, i) => (
                <span key={`${i}-${lemma}`}>
                  {i > 0 ? <span aria-hidden="true">{exampleSep}</span> : null}
                  <SpeakableText
                    className="ella-study-card-example-word"
                    speakText={stripStemCutMarks(lemma)}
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
