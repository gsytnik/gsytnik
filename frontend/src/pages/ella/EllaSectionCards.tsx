import type { MouseEvent } from 'react'
import { goToPath } from '../../navigate.ts'
import {
  COURSE_INTRO_SLUG,
  sectionPath,
  type EllaSection,
  type SectionProgress,
} from './ellaApi.ts'

function progressLabel(progress: SectionProgress | undefined): string {
  if (!progress || progress.total <= 0) {
    return '0 / 0'
  }
  return `${progress.progressed} / ${progress.total}`
}

function onSectionClick(event: MouseEvent<HTMLAnchorElement>, path: string) {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return
  }
  event.preventDefault()
  goToPath(path)
}

export function EllaSectionCards({
  sections,
  progressBySlug,
  introCompleted = false,
}: {
  sections: EllaSection[]
  progressBySlug: Record<string, SectionProgress>
  introCompleted?: boolean
}) {
  if (sections.length === 0) {
    return <p className="ella-section-empty">No sections available yet.</p>
  }

  return (
    <ul className="ella-section-list">
      {sections.map((section) => {
        const hasChildren = (section.children?.length ?? 0) > 0
        const path = sectionPath(section.slug)
        const isCourseIntro = section.slug === COURSE_INTRO_SLUG
        return (
          <li key={section.id}>
            <a
              href={path}
              className="ella-section-card"
              onClick={(event) => onSectionClick(event, path)}
            >
              <span className="ella-section-card-name">{section.name}</span>
              <span className="ella-section-card-meta">
                {isCourseIntro ? (
                  <>
                    <span>{introCompleted ? '1 / 1' : '0 / 1'}</span>
                    <span className="ella-section-card-hint">Intro</span>
                  </>
                ) : (
                  <>
                    <span>{progressLabel(progressBySlug[section.slug])}</span>
                    <span className="ella-section-card-hint">
                      {hasChildren ? 'Browse' : 'Study'}
                    </span>
                  </>
                )}
              </span>
            </a>
          </li>
        )
      })}
    </ul>
  )
}
