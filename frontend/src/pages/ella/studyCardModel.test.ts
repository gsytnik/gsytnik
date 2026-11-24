import { expect, test } from 'vitest'
import type { SessionCard } from './ellaApi.ts'
import {
  cardSpeakPhrases,
  exampleLemmas,
  formSpeakPhrases,
  isAlphabetCard,
  isRootCard,
  verbForms,
} from './studyCardModel.ts'

function card(partial: Partial<SessionCard> & Pick<SessionCard, 'id' | 'direction' | 'front' | 'back'>): SessionCard {
  return partial
}

test('formSpeakPhrases expands он/она and leaves multi-word forms alone', () => {
  expect(formSpeakPhrases('читаю', 0)).toEqual(['я читаю'])
  expect(formSpeakPhrases('читает', 2)).toEqual(['он читает', 'она читает'])
  expect(formSpeakPhrases('мне хочется', 0)).toEqual(['мне хочется'])
  expect(formSpeakPhrases('  ', 0)).toEqual([])
})

test('verbForms reads present_forms and drops blanks', () => {
  expect(
    verbForms(
      card({
        id: 1,
        direction: 'ru_to_en',
        front: 'читать',
        back: 'to read',
        payload: { present_forms: ['читаю', '', 'читает'] },
      }),
    ),
  ).toEqual(['читаю', 'читает'])
  expect(
    verbForms(
      card({
        id: 2,
        direction: 'ru_to_en',
        front: 'дом',
        back: 'house',
      }),
    ),
  ).toEqual([])
})

test('exampleLemmas prefers exampleTts, then payload, then extraTts for non-verbs', () => {
  expect(
    exampleLemmas(
      card({
        id: 1,
        direction: 'letter_to_tts',
        front: 'А',
        back: 'a',
        exampleTts: ['азбука'],
        extraTts: ['ignored'],
      }),
    ),
  ).toEqual(['азбука'])

  expect(
    exampleLemmas(
      card({
        id: 2,
        direction: 'ru_to_en',
        front: 'ста',
        back: 'stand',
        payload: { example_lemmas: ['стать', 'стоять'] },
      }),
    ),
  ).toEqual(['стать', 'стоять'])

  expect(
    exampleLemmas(
      card({
        id: 3,
        direction: 'ru_to_en',
        front: 'читать',
        back: 'to read',
        payload: { present_forms: ['читаю'] },
        extraTts: ['should-not-use'],
      }),
    ),
  ).toEqual([])

  expect(
    exampleLemmas(
      card({
        id: 4,
        direction: 'ru_to_en',
        front: 'ста',
        back: 'stand',
        extraTts: ['стать'],
      }),
    ),
  ).toEqual(['стать'])
})

test('isAlphabetCard and isRootCard detect card kinds', () => {
  expect(
    isAlphabetCard(
      card({ id: 1, direction: 'tts_to_letter', front: 'Speak', back: 'А' }),
    ),
  ).toBe(true)
  expect(
    isRootCard(
      card({
        id: 2,
        direction: 'ru_to_en',
        front: 'ста',
        back: 'stand',
        payload: { root_canonical: 'ста' },
      }),
    ),
  ).toBe(true)
  expect(
    isRootCard(
      card({ id: 3, direction: 'ru_to_en', front: 'дом', back: 'house' }),
    ),
  ).toBe(false)
})

test('cardSpeakPhrases collects unique speakable phrases for a verb card', () => {
  const phrases = cardSpeakPhrases(
    card({
      id: 1,
      direction: 'ru_to_en',
      front: 'читать',
      back: 'to read',
      mainTts: 'читать',
      sentence: 'Я читаю книгу.',
      payload: {
        present_forms: ['читаю', 'читаешь', 'читает', 'читаем', 'читаете', 'читают'],
      },
    }),
  )
  expect(phrases).toContain('читать')
  expect(phrases).toContain('Я читаю книгу.')
  expect(phrases).toContain('я читаю')
  expect(phrases).toContain('он читает')
  expect(phrases).toContain('она читает')
  expect(phrases).toEqual([...new Set(phrases)])
})

test('cardSpeakPhrases for alphabet only uses mainTts', () => {
  expect(
    cardSpeakPhrases(
      card({
        id: 1,
        direction: 'letter_to_tts',
        front: 'А',
        back: 'a',
        mainTts: 'а',
        sentence: 'should-not-include',
      }),
    ),
  ).toEqual(['а'])
})
