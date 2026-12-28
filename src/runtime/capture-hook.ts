import type { BuiltInPattern } from '../types/index.js'
import type { MatchOptions, PatternMatcher } from './core.js'
import type { SelectionCheckpoint, SelectionState } from './selection.js'

/**
 * Result of trying one or more patterns against a value.
 *
 * `payload` is either the original value, an anonymous selection payload, a named
 * selection object, or `undefined` when no pattern matched.
 *
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/getting-started.md#what-typescript-infers
 */
export interface MatchAttempt {
  readonly matched: boolean
  readonly payload: unknown
}

export const UNMATCHED_ATTEMPT: MatchAttempt = { matched: false, payload: undefined }

/**
 * Runtime capture bookkeeping registered lazily by `P.select(...)` and `P.collect(...)`.
 *
 * Programs that never import `P.select` or `P.collect` leave this hook unset and
 * tree-shake `selection.ts`, `selection-rules.ts`, `undefined-captures.ts`, and
 * `pattern-cache.ts` out of `match`, `isMatching`, `assertMatching`, and other `P.*` helpers.
 */
export interface CaptureEngine {
  readonly attempt: (matcher: PatternMatcher, value: unknown, pattern: unknown) => MatchAttempt
  readonly matches: (matcher: PatternMatcher, value: unknown, pattern: unknown) => boolean
  readonly createMatcher: (matcher: PatternMatcher, pattern: unknown) => (candidate: unknown) => boolean
  readonly validateContainer: (pattern: BuiltInPattern) => void
  readonly ensureCollected: (selection: SelectionState, pattern: unknown) => void
  readonly captureUndefined: (pattern: unknown, selection: SelectionState, options: MatchOptions) => void
  readonly clone: (selection: SelectionState) => SelectionState
  readonly commit: (target: SelectionState, source: SelectionState) => void
  readonly checkpoint: (selection: SelectionState) => SelectionCheckpoint
  readonly restore: (selection: SelectionState, checkpoint: SelectionCheckpoint) => void
}

let captureEngine: CaptureEngine | undefined

export function getCaptureEngine(): CaptureEngine | undefined {
  return captureEngine
}

export function registerCaptureEngine(engine: CaptureEngine) {
  captureEngine ??= engine
}
