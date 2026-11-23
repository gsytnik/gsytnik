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
}

export type ProgressSummary = {
  summary: Record<string, SectionProgress>
  introCompleted: boolean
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
  payload?: Record<string, unknown>
}

export const COURSE_INTRO_SLUG = 'course-intro'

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
  progressInflight = fetchProgressSummary()
    .then((progress) => {
      progressCache = progress
      return progress
    })
    .finally(() => {
      progressInflight = null
    })
  return progressInflight
}

export function clearEllaDataCache() {
  sectionsCache = null
  sectionsInflight = null
  progressCache = null
  progressInflight = null
}

export function clearProgressSummaryCache() {
  progressCache = null
  progressInflight = null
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
