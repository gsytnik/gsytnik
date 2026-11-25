import { expect, test } from 'vitest'
import { parseSectionIntro } from './sectionIntro.ts'

test('parseSectionIntro splits headings, ratings, and paragraphs', () => {
  const parts = parseSectionIntro(
    [
      'How ratings work:',
      '',
      'Again: repeat soon',
      'Hard: shorter interval',
      'Good: normal interval',
      'Easy: longer interval',
      '',
      'Study a little every day.',
    ].join('\n'),
  )

  expect(parts).toEqual([
    { kind: 'heading', text: 'How ratings work' },
    { kind: 'rating', term: 'Again', body: 'repeat soon' },
    { kind: 'rating', term: 'Hard', body: 'shorter interval' },
    { kind: 'rating', term: 'Good', body: 'normal interval' },
    { kind: 'rating', term: 'Easy', body: 'longer interval' },
    { kind: 'paragraph', text: 'Study a little every day.' },
  ])
})

test('parseSectionIntro keeps non-rating blocks as paragraphs', () => {
  expect(parseSectionIntro('Hello\n\nWorld')).toEqual([
    { kind: 'paragraph', text: 'Hello' },
    { kind: 'paragraph', text: 'World' },
  ])
})
