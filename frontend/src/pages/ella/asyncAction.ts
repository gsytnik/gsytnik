/** In-flight flag + last error for a single user-triggered action. */
export type AsyncAction = {
  busy: boolean
  error: string
}

export const IDLE_ASYNC_ACTION: AsyncAction = { busy: false, error: '' }
