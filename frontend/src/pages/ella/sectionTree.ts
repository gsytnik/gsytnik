export type EllaSection = {
  id: number
  slug: string
  name: string
  kind: string
  intro?: string
  children: EllaSection[]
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
