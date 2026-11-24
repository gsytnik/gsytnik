import type { SessionCard } from './ellaApi.ts'

/** Present-tense person labels for the usual 1sg…3pl table. */
export const PRESENT_PRONOUNS = ['я', 'ты', 'он/она', 'мы', 'вы', 'они'] as const

/**
 * Present conjugations only — from payload.present_forms.
 * Do not use extraTts here: roots/affixes store example lemmas there.
 */
export function verbForms(card: SessionCard): string[] {
  const raw = card.payload?.present_forms
  if (!Array.isArray(raw)) {
    return []
  }
  return raw.filter((v): v is string => typeof v === 'string' && v.trim() !== '')
}

/** Example lemmas for speakable chips (alphabet pairs, roots/affixes). Not verb conjugations. */
export function exampleLemmas(card: SessionCard): string[] {
  if (card.exampleTts && card.exampleTts.length > 0) {
    return card.exampleTts.filter((v) => v.trim() !== '')
  }
  const fromPayload = card.payload?.example_lemmas
  if (Array.isArray(fromPayload)) {
    return fromPayload.filter(
      (v): v is string => typeof v === 'string' && v.trim() !== '',
    )
  }
  // Roots/affixes mirror lemmas in extraTts; verbs use that for present forms.
  if (verbForms(card).length > 0) {
    return []
  }
  if (card.extraTts && card.extraTts.length > 0) {
    return card.extraTts.filter((v) => v.trim() !== '')
  }
  return []
}

/** Speak strings matching present_pronoun TTS inventory (он/она → two clips). */
export function formSpeakPhrases(form: string, index: number): string[] {
  const f = form.trim()
  if (!f) {
    return []
  }
  // Impersonal / already-phrased slots (e.g. «мне хочется») — no extra pronoun.
  if (/\s/.test(f)) {
    return [f]
  }
  switch (index) {
    case 0:
      return [`я ${f}`]
    case 1:
      return [`ты ${f}`]
    case 2:
      return [`он ${f}`, `она ${f}`]
    case 3:
      return [`мы ${f}`]
    case 4:
      return [`вы ${f}`]
    case 5:
      return [`они ${f}`]
    default:
      return [f]
  }
}

export function lemmaSpeakText(card: SessionCard, russianFace: string): string {
  return card.mainTts?.trim() || russianFace.trim()
}

export function isAlphabetCard(card: SessionCard): boolean {
  return card.direction === 'letter_to_tts' || card.direction === 'tts_to_letter'
}

export function isRootCard(card: SessionCard): boolean {
  return typeof card.payload?.root_canonical === 'string'
}

/** Phrases a card may play — used for session rolling audio prefetch. */
export function cardSpeakPhrases(card: SessionCard): string[] {
  const out: string[] = []
  const add = (value?: string | null) => {
    const t = value?.trim()
    if (t) {
      out.push(t)
    }
  }

  if (isAlphabetCard(card)) {
    add(card.mainTts)
    return [...new Set(out)]
  }

  const enToRu = card.direction.startsWith('en')
  if (enToRu) {
    add(lemmaSpeakText(card, card.back))
  } else if (!isRootCard(card)) {
    add(lemmaSpeakText(card, card.front))
  }

  add(card.sentence)
  for (const t of card.exampleTts ?? []) {
    add(t)
  }
  for (const lemma of exampleLemmas(card)) {
    add(lemma)
  }
  const forms = verbForms(card)
  for (let i = 0; i < forms.length; i++) {
    for (const phrase of formSpeakPhrases(forms[i]!, i)) {
      add(phrase)
    }
  }

  return [...new Set(out)]
}
