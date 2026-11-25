import { useEffect, useRef, useState } from 'react'
import {
  clearEllaDataCache,
  clearProgressSummaryCache,
  getCachedProgressSummary,
  getCachedSections,
  getProgressSummary,
  getSections,
  type EllaSection,
  type SectionProgress,
} from './ellaApi.ts'
import { findSectionBySlug } from './sectionTree.ts'

type UseEllaCurriculumOptions = {
  /** Skip fetching until auth is ready and the user is signed in. */
  enabled: boolean
  /**
   * When set, resolve this slug from the tree and clear a stale sections
   * cache that does not contain it.
   */
  slug?: string
}

export function useEllaCurriculum({ enabled, slug }: UseEllaCurriculumOptions) {
  const [sections, setSections] = useState<EllaSection[] | null>(() =>
    getCachedSections(),
  )
  const [progressBySlug, setProgressBySlug] = useState<Record<string, SectionProgress>>(
    () => getCachedProgressSummary()?.summary ?? {},
  )
  const [introCompleted, setIntroCompleted] = useState(
    () => getCachedProgressSummary()?.introCompleted ?? false,
  )
  const [error, setError] = useState('')
  const progressEpochRef = useRef(0)

  useEffect(() => {
    if (!enabled) {
      return
    }

    let cancelled = false
    const loadEpoch = ++progressEpochRef.current

    async function load() {
      setError('')
      try {
        if (slug) {
          const cached = getCachedSections()
          if (cached && !findSectionBySlug(cached, slug)) {
            clearEllaDataCache()
          }
        }
        const tree = await getSections()
        if (cancelled) {
          return
        }
        setSections(tree)
      } catch {
        if (!cancelled) {
          setError(
            slug ? 'Could not load this section.' : 'Could not load sections.',
          )
          setSections(slug ? null : [])
        }
        return
      }

      try {
        const progress = await getProgressSummary()
        if (!cancelled && loadEpoch === progressEpochRef.current) {
          setProgressBySlug(progress.summary)
          setIntroCompleted(progress.introCompleted)
        }
      } catch {
        // Pages can render without progress counts.
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [enabled, slug])

  async function refreshProgress() {
    clearProgressSummaryCache()
    const epoch = ++progressEpochRef.current
    try {
      const progress = await getProgressSummary()
      if (epoch === progressEpochRef.current) {
        setProgressBySlug(progress.summary)
        setIntroCompleted(progress.introCompleted)
      }
    } catch {
      // Progress refresh is best-effort after mutations / manual refresh.
    }
  }

  let section: EllaSection | null | undefined
  if (!slug) {
    section = undefined
  } else if (sections === null) {
    section = undefined
  } else {
    section = findSectionBySlug(sections, slug)
  }

  return {
    sections,
    section,
    progressBySlug,
    introCompleted,
    error,
    refreshProgress,
  }
}
