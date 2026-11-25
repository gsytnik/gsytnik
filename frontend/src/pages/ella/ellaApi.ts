import { apiFetch } from '../../api.ts'
import { ApiError } from '../../apiError.ts'
import type { EllaSection } from './sectionTree.ts'

export type { EllaSection } from './sectionTree.ts'
export {
  findParentSection,
  findSectionBySlug,
  sectionPath,
  sectionSlugFromPath,
} from './sectionTree.ts'

export type SectionProgress = {
  total: number
  progressed: number
  due: number
}

export type ProgressSummary = {
  summary: Record<string, SectionProgress>
  introCompleted: boolean
}

/** Preset row labels for the Example forms grid (RU column; EN when defined). */
export type FormLabelsPreset = 'persons' | 'gender' | 'cases'

export type FaceLine = { ru: string; en?: string }

/** Known catalogue payload fields used by the study UI. */
export type SessionCardPayload = {
  /** Inflected paradigm shown in the Example forms table (verbs + adjectives). */
  example_forms?: string[]
  example_lemmas?: string[]
  root_canonical?: string
  /** OpenRussian-style POS: v verb, a adjective, s noun, … */
  pos?: string
  /**
   * Row labels for example_forms: presets persons | gender | cases,
   * or an explicit RU string array (length must match forms).
   */
  form_labels?: FormLabelsPreset | string[]
  /** Optional muted EN under each RU row label (explicit arrays or override). */
  form_labels_en?: string[]
  /** Bilingual lines on rule cards (e.g. aspect: process vs result). */
  face_lines?: FaceLine[]
  /**
   * When true on a rule card, muted assistEn is answer-side EN and must wait
   * until reveal (case-use / prep meanings). Question-side assists omit this.
   */
  assist_reveal_only?: boolean
}

export type SessionCard = {
  id: number
  direction: string
  front: string
  back: string
  sentence?: string
  sentenceEn?: string
  gloss?: string
  assistEn?: string
  example?: string
  exampleRevealOnly?: boolean
  mainTts?: string
  exampleTts?: string[]
  extraTts?: string[]
  payload?: SessionCardPayload
}

/** FSRS grade labels matching go-fsrs (Again=1 … Easy=4). */
export type StudyRating = 'again' | 'hard' | 'good' | 'easy'

export const COURSE_INTRO_SLUG = 'course-intro'

/** Intro-only leaves under Course Intro (no study cards). */
export function isCourseIntroLeaf(slug: string): boolean {
  return slug.startsWith('course-intro-')
}

/** Inflection parent or any leaf under it — content is still draft quality. */
export function isInflectionSection(slug: string): boolean {
  return slug === 'inflection' || slug.startsWith('inflection-')
}

export const INFLECTION_CONTENT_NOTICE =
  "This section's content needs work. You're welcome to study it as is, but the material will likely change, and progress on these items may be removed."

export const SECTION_INTRO_PLACEHOLDER =
  'Section intro goes here. A short paragraph will explain what this section covers and how to study it.'

export type EllaSettings = {
  wordCardsDaily: number
  compositionCardsDaily: number
  inflectionCardsDaily: number
  voice: 'male' | 'female'
}

export async function getSettings(): Promise<EllaSettings> {
  const response = await apiFetch('/ella/settings')
  if (!response.ok) {
    throw new ApiError('Failed to load settings', response.status)
  }
  return (await response.json()) as EllaSettings
}

export async function putSettings(settings: EllaSettings): Promise<EllaSettings> {
  const response = await apiFetch('/ella/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  })
  if (!response.ok) {
    throw new ApiError('Failed to save settings', response.status)
  }
  return (await response.json()) as EllaSettings
}

let sectionsCache: EllaSection[] | null = null
let sectionsInflight: Promise<EllaSection[]> | null = null
let progressCache: ProgressSummary | null = null
let progressInflight: Promise<ProgressSummary> | null = null
/** Bumped on clear so a stale in-flight fetch cannot overwrite newer progress. */
let progressFetchGeneration = 0

async function fetchSections(): Promise<EllaSection[]> {
  const response = await apiFetch('/ella/sections')
  if (!response.ok) {
    throw new ApiError('Failed to load sections', response.status)
  }
  let body: unknown
  try {
    body = await response.json()
  } catch {
    throw new ApiError('Sections response was not JSON', response.status)
  }
  if (!Array.isArray(body)) {
    throw new ApiError('Sections response was not a list', response.status)
  }
  return body as EllaSection[]
}

async function fetchProgressSummary(): Promise<ProgressSummary> {
  const response = await apiFetch('/ella/progress-summary')
  if (!response.ok) {
    throw new ApiError('Failed to load progress', response.status)
  }
  return (await response.json()) as ProgressSummary
}

export function getCachedSections(): EllaSection[] | null {
  return sectionsCache
}

export function getCachedProgressSummary(): ProgressSummary | null {
  return progressCache
}

/** Cached curriculum tree — shared across Ella home/section pages. */
export function getSections(): Promise<EllaSection[]> {
  if (sectionsCache) {
    return Promise.resolve(sectionsCache)
  }
  if (sectionsInflight) {
    return sectionsInflight
  }
  sectionsInflight = fetchSections()
    .then((tree) => {
      sectionsCache = tree
      return tree
    })
    .finally(() => {
      sectionsInflight = null
    })
  return sectionsInflight
}

/** Cached progress summary — may refresh in background later if needed. */
export function getProgressSummary(): Promise<ProgressSummary> {
  if (progressCache) {
    return Promise.resolve(progressCache)
  }
  if (progressInflight) {
    return progressInflight
  }
  const generation = progressFetchGeneration
  const request = fetchProgressSummary().then((progress) => {
    if (generation !== progressFetchGeneration) {
      // Cleared while in flight — do not publish stale summary.
      return progress
    }
    progressCache = progress
    return progress
  })
  progressInflight = request.finally(() => {
    if (progressInflight === request) {
      progressInflight = null
    }
  })
  return progressInflight
}

export function clearEllaDataCache() {
  sectionsCache = null
  sectionsInflight = null
  progressCache = null
  progressInflight = null
  progressFetchGeneration++
}

export function clearProgressSummaryCache() {
  progressCache = null
  progressInflight = null
  progressFetchGeneration++
}

export async function startSession(sectionId: number): Promise<SessionCard[]> {
  const response = await apiFetch('/ella/start-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sectionId }),
  })
  if (!response.ok) {
    throw new ApiError('Failed to start session', response.status)
  }
  clearProgressSummaryCache()
  return (await response.json()) as SessionCard[]
}

const GRADE_RATING: Record<StudyRating, number> = {
  again: 1,
  hard: 2,
  good: 3,
  easy: 4,
}

export async function gradeCard(cardId: number, rating: StudyRating): Promise<void> {
  const response = await apiFetch('/ella/grade', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ cardId, rating: GRADE_RATING[rating] }),
  })
  if (!response.ok) {
    throw new ApiError('Failed to grade card', response.status)
  }
  clearProgressSummaryCache()
}

export type CardFlagCategory = 'text' | 'audio' | 'other'

export async function putCardFlag(opts: {
  cardId: number
  category: CardFlagCategory
  note: string
}): Promise<void> {
  const response = await apiFetch('/ella/card-flag', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      cardId: opts.cardId,
      category: opts.category,
      note: opts.note,
    }),
  })
  if (!response.ok) {
    throw new ApiError('Failed to save card flag', response.status)
  }
}

export type AudioLocation = {
  objectKey: string
  url: string
}

export type AudioResolveResult = {
  voice: string
  assets: Record<string, AudioLocation>
}

export async function resolveAudio(texts: string[]): Promise<AudioResolveResult> {
  const response = await apiFetch('/ella/resolve-audio', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texts }),
  })
  if (!response.ok) {
    throw new ApiError('Failed to resolve audio', response.status)
  }
  return (await response.json()) as AudioResolveResult
}

export async function setCourseIntroCompleted(completed: boolean): Promise<void> {
  const response = await apiFetch('/ella/course-intro-completed', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ completed }),
  })
  if (!response.ok) {
    throw new ApiError('Failed to update course intro', response.status)
  }
  if (progressCache) {
    progressCache = { ...progressCache, introCompleted: completed }
  }
}

export function progressLabel(progress: SectionProgress | undefined): string {
  if (!progress || progress.total <= 0) {
    return 'Progress: 0 / 0'
  }
  return `Progress: ${progress.progressed} / ${progress.total}`
}

export function dueLabel(progress: SectionProgress | undefined): string {
  return `Due: ${progress?.due ?? 0}`
}
