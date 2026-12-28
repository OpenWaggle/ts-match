import { PATTERN_MATCHER, PATTERN_TOKEN } from '../patterns/token.js'
import { getCaptureEngine, UNMATCHED_ATTEMPT, type MatchAttempt } from './capture-hook.js'
import { NORMAL_OPTIONS, isMatchablePattern, isObject, type MatchOptions } from './core.js'
import type { SelectionState } from './selection.js'
import { matchTuple, objectPatternMatches } from './object-structures.js'
import { describePatternMismatchWithMatcher, type MismatchDetail } from './mismatch.js'

export type { MatchAttempt, MismatchDetail }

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
  const engine = getCaptureEngine()
  if (engine !== undefined) return engine.matches(matchesPattern, value, pattern)
  const matched = matchesPattern(value, pattern)
  const lateEngine = getCaptureEngine()
  if (lateEngine !== undefined) return lateEngine.matches(matchesPattern, value, pattern)
  return matched
}

/**
 * Creates a pre-analyzed reusable predicate for curried `isMatching(pattern)`.
 *
 * Transitively immutable built-in `P.*` patterns without captures avoid per-call
 * capture analysis and selection-state allocation on every invocation, including
 * guards created before `P.select`/`P.collect` registers the capture engine.
 */
export function createPatternMatcher(pattern: unknown) {
  if (!isObject(pattern)) {
    return (candidate: unknown) => Object.is(candidate, pattern)
  }
  const engine = getCaptureEngine()
  if (engine !== undefined) return engine.createMatcher(matchesPattern, pattern)
  let compiled: ((candidate: unknown) => boolean) | undefined
  return (candidate: unknown) => {
    if (compiled !== undefined) return compiled(candidate)
    const activeEngine = getCaptureEngine()
    if (activeEngine !== undefined) {
      compiled = activeEngine.createMatcher(matchesPattern, pattern)
      return compiled(candidate)
    }
    return matchesPatternWithSelectionValidation(candidate, pattern)
  }
}

/**
 * Evaluates a single pattern against a value without wrapping in an array.
 */
export function attemptSingleMatch(value: unknown, pattern: unknown): MatchAttempt {
  const engine = getCaptureEngine()
  if (engine !== undefined) return engine.attempt(matchesPattern, value, pattern)
  const matched = matchesPattern(value, pattern)
  const lateEngine = getCaptureEngine()
  if (lateEngine !== undefined) return lateEngine.attempt(matchesPattern, value, pattern)
  return matched ? { matched: true, payload: value } : UNMATCHED_ATTEMPT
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
