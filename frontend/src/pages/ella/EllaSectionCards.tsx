import { onSpaLinkClick } from '../../navigate.ts'
import {
  COURSE_INTRO_SLUG,
  dueLabel,
  isCourseIntroLeaf,
  progressLabel,
  sectionPath,
  type EllaSection,
  type SectionProgress,
} from './ellaApi.ts'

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
        const introLeaf = isCourseIntroLeaf(section.slug)

        let hint = 'Study'
        if (isCourseIntro || introLeaf) {
          hint = 'Intro'
        } else if (hasChildren) {
          hint = 'Browse'
        }

        const showProgress = !introLeaf
        const showDue = !isCourseIntro && !introLeaf

        return (
          <li key={section.id}>
            <a
              href={path}
              className="ella-section-card"
              onClick={(event) => onSpaLinkClick(event, path)}
            >
              <span className="ella-section-card-name">{section.name}</span>
              <span className="ella-section-card-hint">{hint}</span>
              {showProgress ? (
                <span className="ella-section-card-progress">
                  {isCourseIntro
                    ? `Progress: ${introCompleted ? '1 / 1' : '0 / 1'}`
                    : progressLabel(progressBySlug[section.slug])}
                </span>
              ) : null}
              {showDue ? (
                <span
                  className="ella-section-card-due"
                  data-has-due={
                    (progressBySlug[section.slug]?.due ?? 0) > 0
                      ? 'true'
                      : undefined
                  }
                >
                  {dueLabel(progressBySlug[section.slug])}
                </span>
              ) : null}
            </a>
          </li>
        )
      })}
    </ul>
  )
}
