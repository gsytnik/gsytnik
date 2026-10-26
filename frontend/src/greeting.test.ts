import { expect, test } from 'vitest'
import { greeting } from './greeting'

test('greeting returns hello', () => {
  expect(greeting()).toBe('hello')
})