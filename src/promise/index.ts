import type { MatchPromiseResult } from '../types/index.js'

/** Converts a promise-producing operation into a resolved discriminated safe result. */
export function safeResult(operation: () => Promise<unknown>): Promise<MatchPromiseResult<unknown>> {
  try {
    return operation().then(
      (value) => ({ ok: true, value }),
      (error: unknown) => ({ ok: false, error }),
    )
  } catch (error) {
    return Promise.resolve({ ok: false, error })
  }
}
