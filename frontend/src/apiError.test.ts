import { expect, test } from 'vitest'
import { ApiError, isApiError } from './apiError.ts'

test('ApiError carries message and status', () => {
  const err = new ApiError('Failed to grade card', 503)
  expect(err).toBeInstanceOf(Error)
  expect(err.name).toBe('ApiError')
  expect(err.message).toBe('Failed to grade card')
  expect(err.status).toBe(503)
  expect(isApiError(err)).toBe(true)
  expect(isApiError(new Error('nope'))).toBe(false)
})
