import { PATTERN_TOKEN } from '../patterns/token.js'
import type { BuiltInPattern, MapEntryPattern } from '../types/index.js'
import { isObject, isPattern, ownPatternKeys, readProperty } from './core.js'

export interface PatternCaptureSummary {
  readonly hasSelect: boolean
  readonly hasCollect: boolean
  readonly collectNames: readonly PropertyKey[]
}

/** What a full summary scan tracks besides the capture flags each scan function returns. */
interface CaptureScan {
  collectNames: PropertyKey[] | undefined
  immutable: boolean
}

const CYCLE_GUARD_DEPTH = 8

const EMPTY_CAPTURE_SUMMARY: PatternCaptureSummary = {
  hasSelect: false,
  hasCollect: false,
  collectNames: [],
}

const frozenSummaryCache = new WeakMap<BuiltInPattern, PatternCaptureSummary>()
const deeplyImmutableCache = new WeakSet<BuiltInPattern>()
const validatedContainerCache = new WeakSet<BuiltInPattern>()
const validatedRootPatternCache = new WeakSet<BuiltInPattern>()

const LEAF_PATTERN_KINDS = new Set<string>([
  'wildcard',
  'primitive',
  'nan',
  'finite',
  'integer',
  'regex',
  'date',
  'error',
  'regexp',
  'nullish',
  'falsy',
  'truthy',
  'temporal',
  'literal',
  'when',
  'instance-of',
])

function isLeafBuiltInPattern(pattern: BuiltInPattern) {
  return LEAF_PATTERN_KINDS.has(pattern[PATTERN_TOKEN])
}

function markIfMutable(scan: CaptureScan | undefined, target: object) {
  if (scan?.immutable && !Object.isFrozen(target)) scan.immutable = false
}

function markIfAccessor(scan: CaptureScan | undefined, target: object, key: PropertyKey) {
  if (!scan?.immutable) return
  const descriptor = Object.getOwnPropertyDescriptor(target, key)
  if (descriptor === undefined || descriptor.get !== undefined || descriptor.set !== undefined) scan.immutable = false
}

function addCollectName(scan: CaptureScan, name: PropertyKey) {
  scan.collectNames ??= []
  if (!scan.collectNames.includes(name)) scan.collectNames.push(name)
}

/** Flag for a pattern that contains `P.select(...)`, returned by the scan functions. */
const SELECT_FLAG = 1

/** Flag for a pattern that contains `P.collect(...)`, returned by the scan functions. */
export const COLLECT_FLAG = 2

// The scan functions return the capture flags of a subpattern. Without a `scan`
// they only find captures and allocate nothing (`captureFlags`); with one they
// also record collect names and immutability (`getPatternCaptureSummary`).

function scanList(
  items: readonly unknown[],
  scan: CaptureScan | undefined,
  depth: number,
  seen: Set<object> | undefined,
) {
  markIfMutable(scan, items)
  let flags = 0
  for (let index = 0; index < items.length; index += 1) {
    markIfAccessor(scan, items, index)
    flags |= scanCaptures(items[index], scan, depth + 1, seen)
  }
  return flags
}

function scanEntries(
  entries: readonly MapEntryPattern[],
  scan: CaptureScan | undefined,
  depth: number,
  seen: Set<object> | undefined,
) {
  markIfMutable(scan, entries)
  let flags = 0
  for (let index = 0; index < entries.length; index += 1) {
    const entry = entries[index]
    if (entry) flags |= scanList(entry, scan, depth, seen)
  }
  return flags
}

function cachedFlags(scan: CaptureScan | undefined, cached: PatternCaptureSummary) {
  if (scan) for (const name of cached.collectNames) addCollectName(scan, name)
  return (cached.hasSelect ? SELECT_FLAG : 0) | (cached.hasCollect ? COLLECT_FLAG : 0)
}

function scanBuiltInChildren(
  pattern: BuiltInPattern,
  scan: CaptureScan | undefined,
  depth: number,
  seen: Set<object> | undefined,
) {
  if ('pattern' in pattern) return scanCaptures(pattern.pattern, scan, depth + 1, seen)
  if ('patterns' in pattern) return scanList(pattern.patterns, scan, depth + 1, seen)
  if ('item' in pattern) return scanCaptures(pattern.item, scan, depth + 1, seen)
  if ('items' in pattern) return scanList(pattern.items, scan, depth + 1, seen)
  if (pattern[PATTERN_TOKEN] === 'map' && pattern.mode === 'entries') {
    return scanEntries(pattern.entries, scan, depth + 1, seen)
  }
  if ('key' in pattern && 'value' in pattern) {
    return scanCaptures(pattern.key, scan, depth + 1, seen) | scanCaptures(pattern.value, scan, depth + 1, seen)
  }
  if ('values' in pattern) return scanList(pattern.values, scan, depth + 1, seen)
  return 0
}

function scanBuiltIn(
  pattern: BuiltInPattern,
  scan: CaptureScan | undefined,
  depth: number,
  seen: Set<object> | undefined,
) {
  if (isLeafBuiltInPattern(pattern)) return 0
  const cached = frozenSummaryCache.get(pattern)
  if (cached) return cachedFlags(scan, cached)

  markIfMutable(scan, pattern)
  const kind = pattern[PATTERN_TOKEN]
  let flags = 0
  if (kind === 'select') flags = SELECT_FLAG
  else if (kind === 'collect') {
    flags = COLLECT_FLAG
    if (scan) addCollectName(scan, pattern.name)
  }
  return flags | scanBuiltInChildren(pattern, scan, depth, seen)
}

function scanCaptures(
  pattern: unknown,
  scan: CaptureScan | undefined,
  depth: number,
  seen: Set<object> | undefined,
): number {
  if (!isObject(pattern)) return 0
  if (isPattern(pattern)) return scanBuiltIn(pattern, scan, depth, seen)
  if (pattern[PATTERN_TOKEN] !== undefined && Object.hasOwn(pattern, PATTERN_TOKEN)) return 0
  const isFunction = typeof pattern === 'function'
  let visited = seen
  if (isFunction || depth >= CYCLE_GUARD_DEPTH) {
    visited ??= new Set<object>()
    if (visited.has(pattern)) return 0
    visited.add(pattern)
  }
  if (isFunction && scan) scan.immutable = false
  if (Array.isArray(pattern)) return scanList(pattern, scan, depth, visited)
  markIfMutable(scan, pattern)
  let flags = 0
  const keys = ownPatternKeys(pattern)
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index]
    if (key === undefined) continue
    markIfAccessor(scan, pattern, key)
    flags |= scanCaptures(readProperty(pattern, key), scan, depth + 1, visited)
  }
  return flags
}

/**
 * Zero-allocation scan for the captures in a pattern: `SELECT_FLAG` when it
 * contains `P.select(...)`, `COLLECT_FLAG` when it contains `P.collect(...)`.
 */
export function captureFlags(pattern: unknown): number {
  return scanCaptures(pattern, undefined, 0, undefined)
}

/**
 * Capture summaries of mutable patterns, kept for the current match attempt in
 * two parallel lists that every attempt reuses, so remembering allocates nothing.
 */
const rememberedPatterns: unknown[] = []
const rememberedSummaries: PatternCaptureSummary[] = []
let rememberedCount = 0

/**
 * Most summaries one attempt remembers. A capture-free match run from a predicate
 * inside an attempt remembers into it too, so without a bound every predicate call
 * would make the list, and each lookup, longer.
 */
const MAX_REMEMBERED_SUMMARIES = 32

/** Index where the current attempt's summaries start, or `-1` outside an attempt. */
let attemptStart = -1

/**
 * Starts reusing capture summaries of mutable patterns until `closeAttemptSummaries`.
 *
 * One attempt asks for the same subpattern's summary several times (placement
 * checks, container checks, collected arrays). A mutable pattern cannot be cached
 * across calls, but it does not change while one attempt evaluates it.
 *
 * @returns The enclosing attempt's start, to pass back to `closeAttemptSummaries`.
 */
export function openAttemptSummaries() {
  const outer = attemptStart
  attemptStart = rememberedCount
  return outer
}

/** Forgets the current attempt's summaries and restores the enclosing attempt. */
export function closeAttemptSummaries(outer: number) {
  for (let index = attemptStart; index < rememberedCount; index += 1) rememberedPatterns[index] = undefined
  rememberedCount = attemptStart
  attemptStart = outer
}

function rememberSummary(pattern: object, summary: PatternCaptureSummary) {
  if (attemptStart < 0 || rememberedCount - attemptStart >= MAX_REMEMBERED_SUMMARIES) return
  rememberedPatterns[rememberedCount] = pattern
  rememberedSummaries[rememberedCount] = summary
  rememberedCount += 1
}

function rememberedSummary(pattern: object) {
  for (let index = rememberedCount - 1; index >= attemptStart; index -= 1) {
    if (rememberedPatterns[index] === pattern) return rememberedSummaries[index]
  }
  return undefined
}

const SELECT_ONLY_SUMMARY: PatternCaptureSummary = { hasSelect: true, hasCollect: false, collectNames: [] }

/**
 * Summarizes whether a pattern contains `P.select(...)` or `P.collect(...)`.
 *
 * Transitively immutable built-in `P.*` patterns (with no mutable children or
 * accessor getters) are cached in a `WeakMap` so repeated evaluations skip tree
 * traversal without risking stale results. Other patterns are summarized once per
 * match attempt (`openAttemptSummaries`).
 */
export function getPatternCaptureSummary(pattern: unknown): PatternCaptureSummary {
  if (!isObject(pattern)) return EMPTY_CAPTURE_SUMMARY
  const builtIn = isPattern(pattern)
  if (builtIn) {
    if (isLeafBuiltInPattern(pattern)) return EMPTY_CAPTURE_SUMMARY
    const cached = frozenSummaryCache.get(pattern)
    if (cached) return cached
  }
  const remembered = rememberedSummary(pattern)
  if (remembered) return remembered

  // Only a built-in pattern's immutability is cached, so plain roots skip the frozen checks.
  const scan: CaptureScan = { collectNames: undefined, immutable: builtIn }
  const flags = scanCaptures(pattern, scan, 0, undefined)
  let summary = EMPTY_CAPTURE_SUMMARY
  if (flags & COLLECT_FLAG) {
    summary = { hasSelect: (flags & SELECT_FLAG) !== 0, hasCollect: true, collectNames: scan.collectNames ?? [] }
  } else if (flags) summary = SELECT_ONLY_SUMMARY

  if (builtIn && scan.immutable) {
    frozenSummaryCache.set(pattern, summary)
    deeplyImmutableCache.add(pattern)
  } else rememberSummary(pattern, summary)
  return summary
}

/**
 * Reports whether a built-in `P.*` pattern is transitively immutable and safe
 * to cache across invocations.
 */
export function isDeeplyImmutableBuiltIn(pattern: BuiltInPattern): boolean {
  if (isLeafBuiltInPattern(pattern)) return true
  if (deeplyImmutableCache.has(pattern)) return true
  getPatternCaptureSummary(pattern)
  return deeplyImmutableCache.has(pattern)
}

export function isValidatedContainer(pattern: BuiltInPattern) {
  return validatedContainerCache.has(pattern)
}

export function markValidatedContainer(pattern: BuiltInPattern) {
  if (isDeeplyImmutableBuiltIn(pattern)) validatedContainerCache.add(pattern)
}

export function isValidatedRootPattern(pattern: unknown) {
  return isPattern(pattern) && validatedRootPatternCache.has(pattern)
}

export function markValidatedRootPattern(pattern: unknown) {
  if (isPattern(pattern) && isDeeplyImmutableBuiltIn(pattern)) validatedRootPatternCache.add(pattern)
}
