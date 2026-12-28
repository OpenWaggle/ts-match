import type { BuiltInPattern } from '../types/index.js'
import { UNMATCHED_ATTEMPT, type CaptureEngine } from './capture-hook.js'
import { isPattern, NORMAL_OPTIONS, type PatternMatcher } from './core.js'
import {
  COLLECT_FLAG,
  captureFlags,
  closeAttemptSummaries,
  getPatternCaptureSummary,
  isDeeplyImmutableBuiltIn,
  isValidatedContainer,
  markValidatedContainer,
  openAttemptSummaries,
} from './pattern-cache.js'
import {
  checkpointSelection,
  cloneSelection,
  commitSelection,
  restoreSelection,
  selectedPayload,
  type SelectionState,
} from './selection.js'
import { ensureCollectedArrays, validateContainerPattern, validatePatternCaptureUsage } from './selection-rules.js'
import { captureUndefinedSelections } from './undefined-captures.js'

function matchCaptures(matcher: PatternMatcher, value: unknown, pattern: unknown, flags: number) {
  const outer = openAttemptSummaries()
  try {
    if (flags & COLLECT_FLAG) validatePatternCaptureUsage(pattern)
    const selection: SelectionState = { mode: 'none', anonymous: undefined, named: undefined, collected: undefined }
    return matcher(value, pattern, selection, NORMAL_OPTIONS) ? selection : undefined
  } finally {
    closeAttemptSummaries(outer)
  }
}

function matches(matcher: PatternMatcher, value: unknown, pattern: unknown) {
  const flags = captureFlags(pattern)
  if (flags === 0) return matcher(value, pattern, undefined, NORMAL_OPTIONS)
  return matchCaptures(matcher, value, pattern, flags) !== undefined
}

function attempt(matcher: PatternMatcher, value: unknown, pattern: unknown) {
  const flags = captureFlags(pattern)
  if (flags === 0) {
    return matcher(value, pattern, undefined, NORMAL_OPTIONS) ? { matched: true, payload: value } : UNMATCHED_ATTEMPT
  }

  const selection = matchCaptures(matcher, value, pattern, flags)
  if (!selection) return UNMATCHED_ATTEMPT
  if (selection.mode === 'anonymous') return { matched: true, payload: selection.anonymous }
  if (selection.mode === 'named') return { matched: true, payload: selectedPayload(selection) }
  return { matched: true, payload: value }
}

function createMatcher(matcher: PatternMatcher, pattern: unknown) {
  if (isPattern(pattern)) {
    const summary = getPatternCaptureSummary(pattern)
    if (!summary.hasSelect && !summary.hasCollect && isDeeplyImmutableBuiltIn(pattern)) {
      return (candidate: unknown) => matcher(candidate, pattern, undefined, NORMAL_OPTIONS)
    }
  }
  return (candidate: unknown) => matches(matcher, candidate, pattern)
}

function validateContainer(pattern: BuiltInPattern) {
  if (!isValidatedContainer(pattern)) {
    validateContainerPattern(pattern)
    markValidatedContainer(pattern)
  }
}

/** Concrete capture engine registered by `P.select(...)` and `P.collect(...)`. */
export const CAPTURE_ENGINE: CaptureEngine = {
  attempt,
  matches,
  createMatcher,
  validateContainer,
  ensureCollected: ensureCollectedArrays,
  captureUndefined: captureUndefinedSelections,
  clone: cloneSelection,
  commit: commitSelection,
  checkpoint: checkpointSelection,
  restore: restoreSelection,
}
