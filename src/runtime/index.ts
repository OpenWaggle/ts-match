import { PATTERN_MATCHER, PATTERN_TOKEN } from '../patterns/token.js'
import { NORMAL_OPTIONS, isMatchablePattern, isObject, isPattern, type MatchOptions } from './core.js'
import { selectedPayload, type SelectionState } from './selection.js'
import {
  COLLECT_FLAG,
  captureFlags,
  closeAttemptSummaries,
  getPatternCaptureSummary,
  isDeeplyImmutableBuiltIn,
  openAttemptSummaries,
} from './pattern-cache.js'
import { validatePatternCaptureUsage } from './selection-rules.js'
import { matchTuple, objectPatternMatches } from './object-structures.js'
import { describePatternMismatchWithMatcher, type MismatchDetail } from './mismatch.js'

export type { MismatchDetail }

export function describePatternMismatch(pattern: unknown, value: unknown): MismatchDetail {
  return describePatternMismatchWithMatcher(matchesPattern, pattern, value)
}

export function matchesPattern(
  value: unknown,
  pattern: unknown,
  selection: SelectionState | undefined = undefined,
  options: MatchOptions = NORMAL_OPTIONS,
): boolean {
  if (isObject(pattern)) {
    if (isMatchablePattern(pattern)) return pattern[PATTERN_MATCHER](matchesPattern, value, pattern, selection, options)
    if (Array.isArray(pattern)) return matchTuple(matchesPattern, value, pattern, selection, options)
    if (pattern[PATTERN_TOKEN] !== undefined && Object.hasOwn(pattern, PATTERN_TOKEN)) return false
    return objectPatternMatches(matchesPattern, value, pattern, selection, options)
  }
  return Object.is(value, pattern)
}

/**
 * Matches a value while validating selection placement for assertion-style APIs.
 *
 * Use this internal helper for APIs that return only a boolean or assertion but
 * still need to enforce the same selection constraints as `match`.
 *
 * @param value - Candidate runtime value.
 * @param pattern - Pattern structure to evaluate.
 * @returns `true` when the value matches the pattern.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/runtime-boundaries.md#check-without-throwing-ismatching
 */
export function matchesPatternWithSelectionValidation(value: unknown, pattern: unknown): boolean {
  const flags = captureFlags(pattern)
  if (flags === 0) return matchesPattern(value, pattern)
  return matchCaptures(value, pattern, flags) !== undefined
}

/**
 * Matches a pattern that contains captures with fresh capture state.
 *
 * Only `P.collect(...)` has placement rules to check before matching; the
 * `P.select(...)` rules are checked while matching.
 *
 * @param flags - The pattern's `captureFlags`.
 * @returns The filled capture state, or `undefined` when the value does not match.
 */
function matchCaptures(value: unknown, pattern: unknown, flags: number) {
  const outer = openAttemptSummaries()
  try {
    if (flags & COLLECT_FLAG) validatePatternCaptureUsage(pattern)
    const selection: SelectionState = { mode: 'none', anonymous: undefined, named: undefined, collected: undefined }
    return matchesPattern(value, pattern, selection) ? selection : undefined
  } finally {
    closeAttemptSummaries(outer)
  }
}

/**
 * Creates a pre-analyzed reusable predicate for curried `isMatching(pattern)`.
 *
 * Transitively immutable built-in `P.*` patterns without captures avoid per-call
 * capture analysis and selection-state allocation on every invocation.
 */
export function createPatternMatcher(pattern: unknown) {
  if (!isObject(pattern)) {
    return (candidate: unknown) => Object.is(candidate, pattern)
  }
  if (isPattern(pattern)) {
    const summary = getPatternCaptureSummary(pattern)
    if (!summary.hasSelect && !summary.hasCollect && isDeeplyImmutableBuiltIn(pattern)) {
      return (candidate: unknown) => matchesPattern(candidate, pattern)
    }
  }
  return (candidate: unknown) => matchesPatternWithSelectionValidation(candidate, pattern)
}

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

const UNMATCHED_ATTEMPT: MatchAttempt = { matched: false, payload: undefined }

/**
 * Evaluates a single pattern against a value without wrapping in an array.
 */
export function attemptSingleMatch(value: unknown, pattern: unknown): MatchAttempt {
  const flags = captureFlags(pattern)
  if (flags === 0) {
    return matchesPattern(value, pattern) ? { matched: true, payload: value } : UNMATCHED_ATTEMPT
  }

  const selection = matchCaptures(value, pattern, flags)
  if (!selection) return UNMATCHED_ATTEMPT
  if (selection.mode === 'anonymous') return { matched: true, payload: selection.anonymous }
  if (selection.mode === 'named') return { matched: true, payload: selectedPayload(selection) }
  return { matched: true, payload: value }
}

/**
 * Attempts to match a value against ordered branch patterns.
 *
 * The first successful pattern wins. Selection helpers transform the handler
 * payload; patterns without selections pass through the original matched value.
 *
 * @param value - Candidate runtime value from a match chain.
 * @param patterns - Ordered pattern alternatives from one branch.
 * @returns Match status and handler payload for the first successful pattern.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/getting-started.md#match-a-value
 */
export function attemptMatch(value: unknown, patterns: readonly unknown[]): MatchAttempt {
  for (let index = 0; index < patterns.length; index += 1) {
    const attempt = attemptSingleMatch(value, patterns[index])
    if (attempt.matched) return attempt
  }

  return UNMATCHED_ATTEMPT
}
