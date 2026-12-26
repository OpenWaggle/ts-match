import { PATTERN_TOKEN } from '../patterns/token.js'
import type { BuiltInPattern, MapEntryPattern } from '../types/index.js'
import { isObject, isPattern, ownPatternKeys, readProperty } from './core.js'
import { ensureCollected, type SelectionState } from './selection.js'
import {
  getPatternCaptureSummary,
  isValidatedContainer,
  isValidatedRootPattern,
  markValidatedContainer,
  markValidatedRootPattern,
} from './pattern-cache.js'

export { getPatternCaptureSummary, isValidatedContainer, markValidatedContainer }

export function containsSelect(pattern: unknown) {
  return getPatternCaptureSummary(pattern).hasSelect
}

export function containsCollect(pattern: unknown) {
  return getPatternCaptureSummary(pattern).hasCollect
}

function assertNoSelect(pattern: unknown, message: string) {
  if (containsSelect(pattern)) throw new TypeError(message)
}

function assertNoContainerSelection(children: readonly unknown[], helper: string) {
  if (children.some(containsSelect)) throw new TypeError(`P.select(...) cannot be used inside P.${helper}(...).`)
}

function assertNoCollect(pattern: unknown, message: string) {
  if (containsCollect(pattern)) throw new TypeError(message)
}

function validateEntryCollectPlacement(entries: readonly MapEntryPattern[], insideExclude: boolean) {
  for (const [keyPattern, valuePattern] of entries) {
    validateCollectPlacement(keyPattern, true, insideExclude)
    validateCollectPlacement(valuePattern, true, insideExclude)
  }
}

function validateRepeatedContainerCollectPlacement(pattern: BuiltInPattern, insideExclude: boolean) {
  const kind = pattern[PATTERN_TOKEN]
  if (kind === 'map') {
    if (pattern.mode === 'homogeneous') {
      validateCollectPlacement(pattern.key, true, insideExclude)
      validateCollectPlacement(pattern.value, true, insideExclude)
    } else validateEntryCollectPlacement(pattern.entries, insideExclude)
    return true
  }
  if ('key' in pattern && 'value' in pattern) {
    validateCollectPlacement(pattern.key, true, insideExclude)
    validateCollectPlacement(pattern.value, true, insideExclude)
    return true
  }
  if ('values' in pattern) {
    for (const value of pattern.values) validateCollectPlacement(value, true, insideExclude)
    return true
  }
  return false
}

function validateBuiltInCollectPlacement(pattern: BuiltInPattern, allowCollect: boolean, insideExclude: boolean) {
  const kind = pattern[PATTERN_TOKEN]
  if (kind === 'collect') {
    if (insideExclude) throw new TypeError('P.exclude(pattern) cannot contain P.collect(...).')
    if (!allowCollect) throw new TypeError('P.collect(name, pattern) can only be used inside repeated containers.')
    validateCollectPlacement(pattern.pattern, true, false)
    return
  }
  if ('pattern' in pattern) {
    validateCollectPlacement(pattern.pattern, allowCollect, kind === 'exclude' || insideExclude)
    return
  }
  if ('patterns' in pattern) {
    for (const child of pattern.patterns) validateCollectPlacement(child, allowCollect, insideExclude)
    return
  }
  if ('item' in pattern) {
    validateCollectPlacement(pattern.item, kind !== 'rest' || allowCollect, insideExclude)
    return
  }
  if ('items' in pattern) {
    for (const item of pattern.items) validateCollectPlacement(item, allowCollect, insideExclude)
    return
  }
  validateRepeatedContainerCollectPlacement(pattern, insideExclude)
}

export function validateCollectPlacement(pattern: unknown, allowCollect: boolean, insideExclude = false): void {
  if (!containsCollect(pattern)) return
  if (isPattern(pattern)) {
    validateBuiltInCollectPlacement(pattern, allowCollect, insideExclude)
    return
  }
  if (Array.isArray(pattern)) {
    for (const item of pattern) validateCollectPlacement(item, allowCollect, insideExclude)
    return
  }
  if (isObject(pattern)) {
    for (const key of ownPatternKeys(pattern))
      validateCollectPlacement(readProperty(pattern, key), allowCollect, insideExclude)
  }
}

export function assertNoCollectInsideExclude(pattern: unknown) {
  if (!containsCollect(pattern)) return
  validateCollectPlacement(pattern, true, false)
}

/**
 * Enforces the selection and collection rules of `P.exclude` and of the
 * repeated container helpers (`P.array`, `P.nonEmptyArray`, `P.record`,
 * `P.nonEmptyRecord`, `P.map`, `P.set`).
 *
 * @param pattern - Built-in pattern to validate; other kinds pass.
 * @throws {TypeError} When the pattern holds a `P.select(...)` or a misplaced `P.collect(...)`.
 * @see https://github.com/OpenWaggle/ts-match#invalid-pattern-helper-placement
 */
export function validateContainerPattern(pattern: BuiltInPattern) {
  const kind = pattern[PATTERN_TOKEN]
  if (kind === 'exclude') {
    assertNoSelect(pattern.pattern, 'P.exclude(pattern) cannot contain P.select(...).')
    assertNoCollect(pattern.pattern, 'P.exclude(pattern) cannot contain P.collect(...).')
    return
  }
  if (kind === 'array' || kind === 'non-empty-array') {
    assertNoContainerSelection([pattern.item], kind === 'array' ? 'array' : 'nonEmptyArray')
  } else if (kind === 'record' || kind === 'non-empty-record') {
    assertNoContainerSelection([pattern.key, pattern.value], kind === 'record' ? 'record' : 'nonEmptyRecord')
  } else if (kind === 'map') {
    assertNoContainerSelection(
      pattern.mode === 'homogeneous' ? [pattern.key, pattern.value] : pattern.entries.flat(),
      'map',
    )
  } else if (kind === 'set') assertNoContainerSelection(pattern.values, 'set')
  else return
  assertNoCollectInsideExclude(pattern)
}

export function ensureCollectedArrays(selection: SelectionState | undefined, pattern: unknown) {
  if (!selection) return
  const names = getPatternCaptureSummary(pattern).collectNames
  for (let index = 0; index < names.length; index += 1) {
    const name = names[index]
    if (name !== undefined) ensureCollected(selection, name)
  }
}

function collectBuiltInSelectCompatibility(
  pattern: BuiltInPattern,
  state: { hasAnonymous: boolean; named: Set<PropertyKey> },
) {
  const kind = pattern[PATTERN_TOKEN]
  if (kind === 'select') {
    if (pattern.name === undefined) state.hasAnonymous = true
    else state.named.add(pattern.name)
    collectSelectCompatibility(pattern.pattern, state)
    return
  }
  if ('pattern' in pattern) collectSelectCompatibility(pattern.pattern, state)
  else if ('patterns' in pattern) {
    for (const child of pattern.patterns) collectSelectCompatibility(child, state)
  } else if ('item' in pattern) collectSelectCompatibility(pattern.item, state)
  else if ('items' in pattern) {
    for (const item of pattern.items) collectSelectCompatibility(item, state)
  }
}

function collectSelectCompatibility(pattern: unknown, state: { hasAnonymous: boolean; named: Set<PropertyKey> }) {
  if (!isObject(pattern) || !containsSelect(pattern)) return
  if (isPattern(pattern)) {
    collectBuiltInSelectCompatibility(pattern, state)
    return
  }
  if (Array.isArray(pattern)) {
    for (const item of pattern) collectSelectCompatibility(item, state)
    return
  }
  for (const key of ownPatternKeys(pattern)) collectSelectCompatibility(readProperty(pattern, key), state)
}

export function validatePatternCaptureUsage(pattern: unknown, knownHasCapture = false) {
  if (isValidatedRootPattern(pattern)) return
  const summary = getPatternCaptureSummary(pattern, knownHasCapture)
  if (!summary.hasCollect) {
    markValidatedRootPattern(pattern)
    return
  }

  validateCollectPlacement(pattern, false)
  if (summary.hasSelect) {
    const selectState = { hasAnonymous: false, named: new Set<PropertyKey>() }
    collectSelectCompatibility(pattern, selectState)
    if (selectState.hasAnonymous) {
      throw new TypeError('P.collect(name, pattern) cannot be mixed with anonymous P.select() in the same pattern.')
    }
    for (const name of summary.collectNames) {
      if (selectState.named.has(name)) {
        throw new TypeError(`P.collect(${String(name)}, pattern) cannot use the same name as P.select(...).`)
      }
    }
  }

  markValidatedRootPattern(pattern)
}
