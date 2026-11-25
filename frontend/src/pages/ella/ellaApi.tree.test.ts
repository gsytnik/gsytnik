import { expect, test } from 'vitest'
import { isInflectionSection } from './ellaApi.ts'
import {
  findParentSection,
  findSectionBySlug,
  type EllaSection,
} from './sectionTree.ts'

test('isInflectionSection covers parent and leaves', () => {
  expect(isInflectionSection('inflection')).toBe(true)
  expect(isInflectionSection('inflection-cases-regular')).toBe(true)
  expect(isInflectionSection('words')).toBe(false)
})

const tree: EllaSection[] = [
  {
    id: 1,
    slug: 'words',
    name: 'Words',
    kind: 'group',
    children: [
      {
        id: 2,
        slug: 'nouns',
        name: 'Nouns',
        kind: 'leaf',
        children: [],
      },
    ],
  },
]

test('findSectionBySlug finds nested sections', () => {
  expect(findSectionBySlug(tree, 'nouns')?.id).toBe(2)
  expect(findSectionBySlug(tree, 'missing')).toBeNull()
})

test('findParentSection returns the parent or null for roots', () => {
  expect(findParentSection(tree, 'nouns')?.slug).toBe('words')
  expect(findParentSection(tree, 'words')).toBeNull()
  expect(findParentSection(tree, 'missing')).toBeNull()
})
