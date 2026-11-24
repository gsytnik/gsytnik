const RATING_LINE = /^(Again|Hard|Good|Easy):\s*(.+)$/i

export type IntroPart =
  | { kind: 'heading'; text: string }
  | { kind: 'rating'; term: string; body: string }
  | { kind: 'paragraph'; text: string }

/** Split seeded intro plain text into readable parts (headings / ratings / paragraphs). */
export function parseSectionIntro(text: string): IntroPart[] {
  const blocks = text
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean)
  const parts: IntroPart[] = []

  for (const block of blocks) {
    if (/^[A-Za-z][A-Za-z0-9 &/-]{0,40}:$/.test(block)) {
      parts.push({ kind: 'heading', text: block.slice(0, -1) })
      continue
    }

    const lines = block.split(/\n/).map((l) => l.trim()).filter(Boolean)
    const allRatings = lines.length > 0 && lines.every((l) => RATING_LINE.test(l))
    if (allRatings) {
      for (const line of lines) {
        const m = line.match(RATING_LINE)
        if (m) {
          parts.push({ kind: 'rating', term: m[1], body: m[2].trim() })
        }
      }
      continue
    }

    parts.push({ kind: 'paragraph', text: block })
  }

  return parts
}
