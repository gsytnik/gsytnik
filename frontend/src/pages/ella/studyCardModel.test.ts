import { expect, test } from 'vitest'
import type { SessionCard } from './ellaApi.ts'
import {
  ADJECTIVE_FORM_PRONOUNS,
  CASE_FORM_LABELS_EN,
  CASE_FORM_LABELS_RU,
  GENDER_WORD_LABELS_EN,
  GENDER_WORD_LABELS_RU,
  VERB_FORM_PRONOUNS,
  cardSpeakPhrases,
  exampleForms,
  exampleLemmas,
  faceLines,
  formRowLabels,
  formRowSpeakPhrases,
  formSpeakPhrases,
  isAlphabetCard,
  isApplicationCard,
  isFormPlaceholder,
  isRootCard,
  isRuleCard,
  applicationAnswerSpeakText,
  showSentenceEnWithFront,
  showSentenceWithFront,
  showStudyAssist,
  splitRuleFront,
  stripStemCutMarks,
} from './studyCardModel.ts'

function card(partial: Partial<SessionCard> & Pick<SessionCard, 'id' | 'direction' | 'front' | 'back'>): SessionCard {
  return partial
}

test('splitRuleFront keeps lemma as title and cue muted', () => {
  expect(splitRuleFront('мать · как меняется основа?')).toEqual({
    lemma: 'мать',
    cue: 'как меняется основа?',
  })
  expect(splitRuleFront('мать (искл.)')).toEqual({
    lemma: 'мать (искл.)',
    cue: null,
  })
  expect(splitRuleFront(' · только cue')).toEqual({
    lemma: ' · только cue',
    cue: null,
  })
})

test('cardSpeakPhrases uses rule lemma without the cue', () => {
  expect(
    cardSpeakPhrases(
      card({
        id: 20,
        direction: 'rule',
        front: 'мать · как меняется основа?',
        back: 'матер-',
        mainTts: undefined,
      }),
    ),
  ).toEqual(['мать'])
})

test('application visibility gates sentence and keeps assistEn', () => {
  const app = card({
    id: 30,
    direction: 'application',
    front: 'мать + родительный',
    back: 'матери',
    assistEn: 'genitive of mother',
    sentence: 'У меня нет матери.',
    sentenceEn: 'I have no mother.',
  })
  expect(showStudyAssist(app, false)).toBe(true)
  expect(showStudyAssist(app, true)).toBe(true)
  expect(showSentenceWithFront(app, false)).toBe(false)
  expect(showSentenceWithFront(app, true)).toBe(true)
  expect(showSentenceEnWithFront(app, false)).toBe(false)
  expect(showSentenceEnWithFront(app, true)).toBe(true)
})

test('non-application ru_to_en keeps sentence on front before reveal', () => {
  const vocab = card({
    id: 31,
    direction: 'ru_to_en',
    front: 'мать',
    back: 'mother',
    sentence: 'Моя мать дома.',
  })
  expect(showSentenceWithFront(vocab, false)).toBe(true)
  expect(showSentenceWithFront(vocab, true)).toBe(true)
  expect(showStudyAssist(vocab, false)).toBe(false)
})

test('en_to_ru assist only before reveal', () => {
  const enRu = card({
    id: 32,
    direction: 'en_to_ru',
    front: 'mother',
    back: 'мать',
    assistEn: 'hint',
  })
  expect(showStudyAssist(enRu, false)).toBe(true)
  expect(showStudyAssist(enRu, true)).toBe(false)
})

test('rule assist_reveal_only waits until reveal; question assist stays pre-reveal', () => {
  const caseUse = card({
    id: 33,
    direction: 'rule',
    front: 'дательный',
    back: 'кому?/чему?',
    assistEn: 'Dative: indirect object (to/for whom?)',
    payload: { assist_reveal_only: true },
  })
  expect(showStudyAssist(caseUse, false)).toBe(false)
  expect(showStudyAssist(caseUse, true)).toBe(true)

  const stemQ = card({
    id: 34,
    direction: 'rule',
    front: 'мать · как меняется основа?',
    back: 'матер-',
    assistEn: 'how does the stem change?',
  })
  expect(showStudyAssist(stemQ, false)).toBe(true)
  expect(showStudyAssist(stemQ, true)).toBe(true)
})

test('application answer TTS prefers the sentence over bare form', () => {
  const app = card({
    id: 21,
    direction: 'application',
    front: 'мать + родительный',
    back: 'матери',
    mainTts: 'матери',
    sentence: 'У меня нет матери.',
  })
  expect(applicationAnswerSpeakText(app)).toBe('У меня нет матери.')
  expect(cardSpeakPhrases(app)).toEqual(['У меня нет матери.'])
  expect(
    applicationAnswerSpeakText(
      card({
        id: 22,
        direction: 'application',
        front: 'читать · я',
        back: 'читаю',
        mainTts: 'читаю',
      }),
    ),
  ).toBe('читаю')
})

test('formSpeakPhrases expands он/она and skips placeholders', () => {
  expect(formSpeakPhrases('читаю', 'я')).toEqual(['я читаю'])
  expect(formSpeakPhrases('читает', 'он/она')).toEqual(['он читает', 'она читает'])
  expect(formSpeakPhrases('морское', 'оно')).toEqual(['оно морское'])
  expect(formSpeakPhrases('мне хочется', 'я')).toEqual(['мне хочется'])
  expect(formSpeakPhrases('-', 'он/она')).toEqual([])
  expect(formSpeakPhrases('—', 'я')).toEqual([])
  expect(isFormPlaceholder('-')).toBe(true)
})

test('exampleForms keeps fixed slots and normalizes blanks to -', () => {
  expect(
    exampleForms(
      card({
        id: 1,
        direction: 'ru_to_en',
        front: 'морской',
        back: 'sea; seaside',
        payload: {
          pos: 'a',
          example_forms: ['морской', 'морская', 'морское', 'морские'],
          present_forms: ['ignored'],
        },
      }),
    ),
  ).toEqual(['морской', 'морская', 'морское', 'морские'])
  expect(
    exampleForms(
      card({
        id: 2,
        direction: 'ru_to_en',
        front: 'ходить',
        back: 'to walk',
        payload: {
          pos: 'v',
          present_forms: ['хожу', 'ходишь', '', 'ходим', 'ходите', 'ходят'],
        },
      }),
    ),
  ).toEqual(['хожу', 'ходишь', '-', 'ходим', 'ходите', 'ходят'])
  expect(
    exampleForms(
      card({
        id: 3,
        direction: 'ru_to_en',
        front: 'ходить',
        back: 'to walk',
        payload: {
          pos: 'v',
          present_forms: ['хожу', 'ходишь', 'ходит'],
        },
      }),
    ),
  ).toEqual([])
  expect(
    exampleForms(
      card({
        id: 4,
        direction: 'ru_to_en',
        front: 'дом',
        back: 'house',
      }),
    ),
  ).toEqual([])
})

test('formRowLabels uses POS then length when form_labels is absent', () => {
  expect(
    formRowLabels(
      card({
        id: 1,
        direction: 'ru_to_en',
        front: 'морской',
        back: 'sea',
        payload: { pos: 'a' },
      }),
      ['морской', 'морская', 'морское', 'морские'],
    ),
  ).toEqual(ADJECTIVE_FORM_PRONOUNS.map((ru) => ({ ru })))
  expect(
    formRowLabels(
      card({
        id: 2,
        direction: 'ru_to_en',
        front: 'читать',
        back: 'to read',
        payload: { pos: 'v' },
      }),
      ['читаю', 'читаешь', 'читает', 'читаем', 'читаете', 'читают'],
    ),
  ).toEqual(VERB_FORM_PRONOUNS.map((ru) => ({ ru })))
  expect(
    formRowLabels(
      card({ id: 3, direction: 'ru_to_en', front: 'x', back: 'y' }),
      ['a', 'b', 'c', 'd'],
    ),
  ).toEqual(ADJECTIVE_FORM_PRONOUNS.map((ru) => ({ ru })))
})

test('exampleLemmas prefers exampleTts, then payload, then extraTts for non-forms cards', () => {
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
        payload: {
          pos: 'v',
          present_forms: ['читаю', 'читаешь', 'читает', 'читаем', 'читаете', 'читают'],
        },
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

test('card kind helpers detect alphabet, root, rule, and application', () => {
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
  expect(
    isRuleCard(card({ id: 4, direction: 'rule', front: 'мать', back: 'mother' })),
  ).toBe(true)
  expect(
    isApplicationCard(
      card({ id: 5, direction: 'application', front: 'мать', back: 'матери' }),
    ),
  ).toBe(true)
})

test('cardSpeakPhrases collects unique speakable phrases for verb and adjective cards', () => {
  const verbPhrases = cardSpeakPhrases(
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
  expect(verbPhrases).toContain('читать')
  expect(verbPhrases).toContain('Я читаю книгу.')
  expect(verbPhrases).toContain('я читаю')
  expect(verbPhrases).toContain('он читает')
  expect(verbPhrases).toContain('она читает')
  expect(verbPhrases).toEqual([...new Set(verbPhrases)])

  const adjPhrases = cardSpeakPhrases(
    card({
      id: 2,
      direction: 'ru_to_en',
      front: 'морской',
      back: 'sea; seaside',
      mainTts: 'морской',
      payload: {
        pos: 'a',
        example_forms: ['морской', 'морская', 'морское', 'морские'],
      },
    }),
  )
  expect(adjPhrases).toContain('он морской')
  expect(adjPhrases).toContain('она морская')
  expect(adjPhrases).toContain('оно морское')
  expect(adjPhrases).toContain('они морские')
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

test('stripStemCutMarks removes pipe cut marks only', () => {
  expect(stripStemCutMarks('люб|ить')).toBe('любить')
  expect(stripStemCutMarks('пис|ать → пиш|у')).toBe('писать → пишу')
  expect(stripStemCutMarks('мать · cue')).toBe('мать · cue')
})

test('formRowLabels honors form_labels presets and custom arrays', () => {
  const six = ['a', 'b', 'c', 'd', 'e', 'f']
  const four = ['a', 'b', 'c', 'd']
  expect(
    formRowLabels(
      card({
        id: 1,
        direction: 'ru_to_en',
        front: 'читать',
        back: 'read',
        payload: { form_labels: 'persons' },
      }),
      six,
    ),
  ).toEqual(VERB_FORM_PRONOUNS.map((ru) => ({ ru })))
  expect(
    formRowLabels(
      card({
        id: 2,
        direction: 'ru_to_en',
        front: 'читал',
        back: 'read',
        payload: { form_labels: 'gender' },
      }),
      four,
    ),
  ).toEqual(
    GENDER_WORD_LABELS_RU.map((ru, i) => ({
      ru,
      en: GENDER_WORD_LABELS_EN[i],
    })),
  )
  expect(
    formRowLabels(
      card({
        id: 3,
        direction: 'ru_to_en',
        front: 'дом',
        back: 'house',
        payload: { form_labels: 'cases' },
      }),
      six,
    ),
  ).toEqual(
    CASE_FORM_LABELS_RU.map((ru, i) => ({
      ru,
      en: CASE_FORM_LABELS_EN[i],
    })),
  )
  expect(
    formRowLabels(
      card({
        id: 4,
        direction: 'ru_to_en',
        front: 'x',
        back: 'y',
        payload: {
          form_labels: ['именительный', 'родительный'],
          form_labels_en: ['nominative', 'genitive'],
        },
      }),
      ['дом', 'дома'],
    ),
  ).toEqual([
    { ru: 'именительный', en: 'nominative' },
    { ru: 'родительный', en: 'genitive' },
  ])
})

test('formRowSpeakPhrases speaks form alone for cases and gender words', () => {
  const caseCard = card({
    id: 1,
    direction: 'ru_to_en',
    front: 'дом',
    back: 'house',
    payload: { form_labels: 'cases' },
  })
  expect(formRowSpeakPhrases(caseCard, 'дома', { ru: 'родительный', en: 'genitive' })).toEqual([
    'дома',
  ])
  const genderWordCard = card({
    id: 2,
    direction: 'ru_to_en',
    front: 'читал',
    back: 'read',
    payload: { form_labels: 'gender' },
  })
  expect(
    formRowSpeakPhrases(genderWordCard, 'читал', {
      ru: 'мужской',
      en: 'masculine',
    }),
  ).toEqual(['читал'])
  const pastPronouns = card({
    id: 3,
    direction: 'ru_to_en',
    front: 'читал',
    back: 'read',
    payload: { form_labels: ['он', 'она', 'оно', 'они'] },
  })
  expect(formRowSpeakPhrases(pastPronouns, 'читал', { ru: 'он' })).toEqual(['он читал'])
  expect(formSpeakPhrases('люб|ил', 'он')).toEqual(['он любил'])
})

test('exampleForms allows six slots without pos for case paradigms', () => {
  expect(
    exampleForms(
      card({
        id: 1,
        direction: 'ru_to_en',
        front: 'дом',
        back: 'house',
        payload: {
          form_labels: 'cases',
          example_forms: ['дом', 'дома', 'дому', 'дом', 'домом', 'доме'],
        },
      }),
    ),
  ).toHaveLength(6)
})

test('cardSpeakPhrases strips stem cut marks from lemma and forms', () => {
  expect(
    cardSpeakPhrases(
      card({
        id: 1,
        direction: 'ru_to_en',
        front: 'люб|ить',
        back: 'to love',
        payload: {
          form_labels: 'persons',
          example_forms: ['люб|лю', 'люб|ишь', 'люб|ит', 'люб|им', 'люб|ите', 'люб|ят'],
        },
      }),
    ),
  ).toEqual(
    expect.arrayContaining(['любить', 'я люблю', 'он любит', 'она любит']),
  )
})

test('faceLines normalizes payload.face_lines', () => {
  const lines = faceLines(
    card({
      id: 1,
      direction: 'rule',
      front: 'видеть',
      back: 'see',
      payload: {
        face_lines: [
          { ru: '  процесс ', en: ' process ' },
          { ru: 'результат', en: 'result' },
          { ru: '  ', en: 'skip' },
        ],
      },
    }),
  )
  expect(lines).toEqual([
    { ru: 'процесс', en: 'process' },
    { ru: 'результат', en: 'result' },
  ])
  expect(
    cardSpeakPhrases(
      card({
        id: 2,
        direction: 'rule',
        front: 'видеть',
        back: 'see',
        payload: { face_lines: [{ ru: 'процесс' }] },
      }),
    ),
  ).toContain('процесс')
})
