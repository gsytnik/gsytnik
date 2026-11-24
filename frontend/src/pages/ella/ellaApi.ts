import { apiFetch } from '../../api.ts'

export type EllaSection = {
  id: number
  slug: string
  name: string
  kind: string
  intro?: string
  children: EllaSection[]
}

export type SectionProgress = {
  total: number
  progressed: number
  due: number
}

export type ProgressSummary = {
  summary: Record<string, SectionProgress>
  introCompleted: boolean
}

/** Known catalogue payload fields used by the study UI. */
export type SessionCardPayload = {
  present_forms?: string[]
  example_lemmas?: string[]
  root_canonical?: string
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
    throw new Error('Failed to load settings')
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
    throw new Error('Failed to save settings')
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
    throw new Error('Failed to load sections')
  }
  return (await response.json()) as EllaSection[]
}

async function fetchProgressSummary(): Promise<ProgressSummary> {
  const response = await apiFetch('/ella/progress-summary')
  if (!response.ok) {
    throw new Error('Failed to load progress')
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
    throw new Error('Failed to start session')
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
    throw new Error('Failed to grade card')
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
    throw new Error('Failed to save card flag')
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
    throw new Error('Failed to resolve audio')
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
    throw new Error('Failed to update course intro')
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

export function findSectionBySlug(
  sections: EllaSection[],
  slug: string,
): EllaSection | null {
  for (const section of sections) {
    if (section.slug === slug) {
      return section
    }
    const nested = findSectionBySlug(section.children ?? [], slug)
    if (nested) {
      return nested
    }
  }
  return null
}

/** Parent of slug in the tree, or null if slug is a root / missing. */
export function findParentSection(
  sections: EllaSection[],
  slug: string,
): EllaSection | null {
  function walk(
    nodes: EllaSection[],
    parent: EllaSection | null,
  ): EllaSection | null | undefined {
    for (const node of nodes) {
      if (node.slug === slug) {
        return parent
      }
      const hit = walk(node.children ?? [], node)
      if (hit !== undefined) {
        return hit
      }
    }
    return undefined
  }
  const hit = walk(sections, null)
  return hit === undefined ? null : hit
}

export function sectionPath(slug: string): string {
  // Keep encode for odd characters; slugs are kebab-case now (no `/`).
  // Future multi-language: `/ella/${lang}/s/${encodeURIComponent(slug)}`
  return `/ella/s/${encodeURIComponent(slug)}`
}

export function sectionSlugFromPath(pathname: string = window.location.pathname): string {
  const normalized = pathname.replace(/\/+$/, '') || '/'
  const prefix = '/ella/s/'
  if (!normalized.startsWith(prefix) || normalized.length <= prefix.length) {
    return ''
  }
  try {
    return decodeURIComponent(normalized.slice(prefix.length))
  } catch {
    return normalized.slice(prefix.length)
  }
}
