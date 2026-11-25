import type { SessionCard } from './ellaApi.ts'

/** Present-tense person labels for the usual 1sg…3pl verb table. */
export const VERB_FORM_PRONOUNS = ['я', 'ты', 'он/она', 'мы', 'вы', 'они'] as const

/** Nominative gender/number labels for long-form adjectives. */
export const ADJECTIVE_FORM_PRONOUNS = ['он', 'она', 'оно', 'они'] as const

/** Six Russian case names (noun/adjective paradigms). */
export const CASE_FORM_LABELS_RU = [
  'именительный',
  'родительный',
  'дательный',
  'винительный',
  'творительный',
  'предложный',
] as const

export const CASE_FORM_LABELS_EN = [
  'nominative',
  'genitive',
  'dative',
  'accusative',
  'instrumental',
  'prepositional',
] as const

/** Past-tense / gender word labels (not short pronouns). */
export const GENDER_WORD_LABELS_RU = [
  'мужской',
  'женский',
  'средний',
  'множественное',
] as const

export const GENDER_WORD_LABELS_EN = [
  'masculine',
  'feminine',
  'neuter',
  'plural',
] as const

const CASE_LABEL_RU_SET = new Set<string>(CASE_FORM_LABELS_RU)
const GENDER_WORD_RU_SET = new Set<string>(GENDER_WORD_LABELS_RU)
const SHORT_GENDER_PRONOUNS = new Set<string>(ADJECTIVE_FORM_PRONOUNS)

export type FormRowLabel = { ru: string; en?: string }

/** Display-only stem cut marks (OpenRussian-style); strip before TTS. */
export function stripStemCutMarks(text: string): string {
  return text.replace(/\|/g, '')
}

const FORM_PLACEHOLDERS = new Set(['', '-', '—', '–'])

/** True for empty / dash slots that keep paradigm index alignment. */
export function isFormPlaceholder(form: string): boolean {
  return FORM_PLACEHOLDERS.has(form.trim())
}

function expectedFormCount(card: SessionCard): 4 | 6 | null {
  const pos = card.payload?.pos?.trim().toLowerCase()
  if (pos === 'a') {
    return 4
  }
  if (pos === 'v') {
    return 6
  }
  return null
}

/**
 * Example-form paradigm for the study table.
 * Prefers payload.example_forms; falls back to legacy present_forms (verbs).
 * Always 6 slots (verb) or 4 (adjective); missing cells are `-`.
 */
export function exampleForms(card: SessionCard): string[] {
  const raw = card.payload?.example_forms ?? card.payload?.present_forms
  if (!Array.isArray(raw)) {
    return []
  }
  const slots = raw.map((v) => {
    if (typeof v !== 'string') {
      return '-'
    }
    const t = v.trim()
    return isFormPlaceholder(t) ? '-' : t
  })
  const expected = expectedFormCount(card)
  if (expected != null) {
    if (slots.length !== expected) {
      return []
    }
  } else if (slots.length !== 4 && slots.length !== 6) {
    return []
  }
  if (slots.every((s) => s === '-')) {
    return []
  }
  return slots
}

function formLabelsPresetRows(
  preset: string,
  formCount: number,
): FormRowLabel[] | null {
  if (preset === 'persons' && formCount === VERB_FORM_PRONOUNS.length) {
    return VERB_FORM_PRONOUNS.map((ru) => ({ ru }))
  }
  if (preset === 'gender' && formCount === GENDER_WORD_LABELS_RU.length) {
    return GENDER_WORD_LABELS_RU.map((ru, i) => ({
      ru,
      en: GENDER_WORD_LABELS_EN[i],
    }))
  }
  if (preset === 'cases' && formCount === CASE_FORM_LABELS_RU.length) {
    return CASE_FORM_LABELS_RU.map((ru, i) => ({
      ru,
      en: CASE_FORM_LABELS_EN[i],
    }))
  }
  return null
}

function formRowLabelsFromHeuristics(
  card: SessionCard,
  forms: string[],
): FormRowLabel[] {
  const pos = card.payload?.pos?.trim().toLowerCase()
  let pronouns: readonly string[]
  if (pos === 'a') {
    pronouns = ADJECTIVE_FORM_PRONOUNS
  } else if (pos === 'v') {
    pronouns = VERB_FORM_PRONOUNS
  } else if (forms.length === ADJECTIVE_FORM_PRONOUNS.length) {
    pronouns = ADJECTIVE_FORM_PRONOUNS
  } else if (forms.length === VERB_FORM_PRONOUNS.length) {
    pronouns = VERB_FORM_PRONOUNS
  } else {
    pronouns = forms.map(() => '')
  }
  return pronouns.map((ru) => ({ ru }))
}

/** RU/EN row labels for the example forms grid; honors payload.form_labels first. */
export function formRowLabels(
  card: SessionCard,
  forms: string[],
): readonly FormRowLabel[] {
  const raw = card.payload?.form_labels
  if (typeof raw === 'string') {
    const preset = formLabelsPresetRows(raw, forms.length)
    if (preset) {
      return preset
    }
  }
  if (Array.isArray(raw) && raw.length === forms.length) {
    const en = card.payload?.form_labels_en
    return raw.map((ru, i) => {
      const ruLabel = typeof ru === 'string' ? ru.trim() : ''
      const enLabel =
        en && typeof en[i] === 'string' ? en[i]!.trim() || undefined : undefined
      return { ru: ruLabel, en: enLabel }
    })
  }
  return formRowLabelsFromHeuristics(card, forms)
}

function speakFormOnlyForLabel(card: SessionCard, labelRu: string): boolean {
  const preset = card.payload?.form_labels
  if (preset === 'cases') {
    return true
  }
  if (preset === 'gender') {
    return true
  }
  if (preset === 'persons') {
    return false
  }
  if (Array.isArray(preset)) {
    if (CASE_LABEL_RU_SET.has(labelRu)) {
      return true
    }
    if (GENDER_WORD_RU_SET.has(labelRu)) {
      return true
    }
    if (SHORT_GENDER_PRONOUNS.has(labelRu)) {
      return false
    }
  }
  return false
}

/** Example lemmas for speakable chips (alphabet pairs, roots/affixes). Not conjugations. */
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
  // Roots/affixes mirror lemmas in extraTts; verbs/adjectives use that for forms.
  if (exampleForms(card).length > 0) {
    return []
  }
  if (card.extraTts && card.extraTts.length > 0) {
    return card.extraTts.filter((v) => v.trim() !== '')
  }
  return []
}

/**
 * Speak strings for one table row.
 * Placeholders and empty → no audio. Verb «он/она» → two clips.
 */
export function formSpeakPhrases(
  form: string,
  pronounLabel: string,
  opts?: { speakFormOnly?: boolean },
): string[] {
  const f = stripStemCutMarks(form.trim())
  if (!f || isFormPlaceholder(f)) {
    return []
  }
  if (opts?.speakFormOnly) {
    return [f]
  }
  // Impersonal / already-phrased slots (e.g. «мне хочется») — no extra pronoun.
  if (/\s/.test(f)) {
    return [f]
  }
  const label = pronounLabel.trim()
  if (!label) {
    return [f]
  }
  if (label === 'он/она') {
    return [`он ${f}`, `она ${f}`]
  }
  return [`${label} ${f}`]
}

/** Speak strings for one example-forms row (label-aware). */
export function formRowSpeakPhrases(
  card: SessionCard,
  form: string,
  label: FormRowLabel,
): string[] {
  return formSpeakPhrases(form, label.ru, {
    speakFormOnly: speakFormOnlyForLabel(card, label.ru),
  })
}

export function lemmaSpeakText(card: SessionCard, russianFace: string): string {
  const spoken = card.mainTts?.trim() || russianFace.trim()
  return stripStemCutMarks(spoken)
}

/** Bilingual rule-card face lines from payload.face_lines. */
export function faceLines(card: SessionCard): { ru: string; en?: string }[] {
  const raw = card.payload?.face_lines
  if (!Array.isArray(raw)) {
    return []
  }
  const out: { ru: string; en?: string }[] = []
  for (const line of raw) {
    if (!line || typeof line.ru !== 'string') {
      continue
    }
    const ru = line.ru.trim()
    if (!ru) {
      continue
    }
    const en = typeof line.en === 'string' ? line.en.trim() || undefined : undefined
    out.push({ ru, en })
  }
  return out
}

/**
 * Application answer audio. Prefer the example sentence so isolated declined
 * forms (e.g. матери) are not misread by TTS.
 */
export function applicationAnswerSpeakText(card: SessionCard): string {
  const sentence = card.sentence?.trim()
  if (sentence) {
    return stripStemCutMarks(sentence)
  }
  return lemmaSpeakText(card, card.back)
}

/**
 * Rule fronts often pack `lemma · cue` (e.g. stem-change prompts).
 * Title keeps the lemma; cue renders muted under it.
 */
export function splitRuleFront(front: string): { lemma: string; cue: string | null } {
  const sep = ' · '
  const i = front.indexOf(sep)
  if (i <= 0) {
    return { lemma: front, cue: null }
  }
  const lemma = front.slice(0, i).trim()
  const cue = front.slice(i + sep.length).trim()
  if (!lemma || !cue) {
    return { lemma: front, cue: null }
  }
  return { lemma, cue }
}

export function isAlphabetCard(card: SessionCard): boolean {
  return card.direction === 'letter_to_tts' || card.direction === 'tts_to_letter'
}

export function isRootCard(card: SessionCard): boolean {
  return typeof card.payload?.root_canonical === 'string'
}

export function isApplicationCard(card: SessionCard): boolean {
  return card.direction === 'application'
}

export function isRuleCard(card: SessionCard): boolean {
  return card.direction === 'rule'
}

/**
 * Muted assistEn visibility.
 * - application: always (question-side EN)
 * - rule: always, unless payload.assist_reveal_only (answer-side EN → after reveal)
 * - en→ru: only pre-reveal
 */
export function showStudyAssist(card: SessionCard, revealed: boolean): boolean {
  if (!card.assistEn?.trim()) {
    return false
  }
  if (isRuleCard(card)) {
    if (card.payload?.assist_reveal_only) {
      return revealed
    }
    return true
  }
  if (isApplicationCard(card)) {
    return true
  }
  return !revealed && card.direction.startsWith('en')
}

/**
 * RU example sentence beside the front (ru-side cards). Application cards
 * hide it until the answer is revealed; other directions keep prior behavior.
 */
export function showSentenceWithFront(card: SessionCard, revealed: boolean): boolean {
  if (!card.sentence?.trim()) {
    return false
  }
  if (card.direction.startsWith('en')) {
    return false
  }
  if (isApplicationCard(card)) {
    return revealed
  }
  return true
}

/** English sentence gloss on the ru-side front area — only after reveal. */
export function showSentenceEnWithFront(card: SessionCard, revealed: boolean): boolean {
  return (
    Boolean(card.sentenceEn?.trim()) && revealed && !card.direction.startsWith('en')
  )
}

/** Phrases a card may play — used for session rolling audio prefetch. */
export function cardSpeakPhrases(card: SessionCard): string[] {
  const out: string[] = []
  const add = (value?: string | null) => {
    const t = stripStemCutMarks(value?.trim() ?? '')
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
  } else if (isApplicationCard(card)) {
    add(applicationAnswerSpeakText(card))
  } else if (isRuleCard(card)) {
    add(lemmaSpeakText(card, splitRuleFront(card.front).lemma))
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
  for (const line of faceLines(card)) {
    add(line.ru)
  }
  const forms = exampleForms(card)
  const labels = formRowLabels(card, forms)
  for (let i = 0; i < forms.length; i++) {
    for (const phrase of formRowSpeakPhrases(card, forms[i]!, labels[i]!)) {
      add(phrase)
    }
  }

  return [...new Set(out)]
}
