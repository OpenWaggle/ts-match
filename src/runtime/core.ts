import { PATTERN_MATCHER, PATTERN_TOKEN } from '../patterns/token.js'
import type { BuiltInPattern } from '../types/index.js'
import type { SelectionState } from './selection.js'

/**
 * Object shape that can be read by string and symbol keys during pattern checks.
 *
 * This keeps runtime property access explicit after unknown values have been
 * narrowed to non-null objects or functions.
 *
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#object-semantics
 */
export interface IndexableObject {
  readonly [key: string]: unknown
  readonly [key: symbol]: unknown
}

/**
 * Runtime options that tune structural pattern semantics for a nested match.
 *
 * `exact` is enabled only through `P.exact(...)`; ordinary object and
 * required-entry collection patterns remain partial and allow additional keys or
 * collection entries.
 *
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#object-semantics
 */
export interface MatchOptions {
  readonly exact: boolean
  readonly allowCollect: boolean
}

export type PatternMatcher = (
  value: unknown,
  pattern: unknown,
  selection: SelectionState | undefined,
  options: MatchOptions,
) => boolean

/** Runtime matcher function attached to a `P.*` helper via `PATTERN_MATCHER`. */
export type PatternMatchFn = (
  matcher: PatternMatcher,
  value: unknown,
  pattern: BuiltInPattern,
  selection: SelectionState | undefined,
  options: MatchOptions,
) => boolean

interface PatternWithMatcher {
  readonly [PATTERN_MATCHER]: PatternMatchFn
}

export const NORMAL_OPTIONS: MatchOptions = { exact: false, allowCollect: false }
const EXACT_OPTIONS: MatchOptions = { exact: true, allowCollect: false }
const COLLECT_OPTIONS: MatchOptions = { exact: false, allowCollect: true }
const EXACT_COLLECT_OPTIONS: MatchOptions = { exact: true, allowCollect: true }

export function exactOptions(options: MatchOptions): MatchOptions {
  return options.allowCollect ? EXACT_COLLECT_OPTIONS : EXACT_OPTIONS
}

export function repeatedOptions(options: MatchOptions): MatchOptions {
  return options.exact ? EXACT_COLLECT_OPTIONS : COLLECT_OPTIONS
}

/**
 * Narrows unknown values to non-null objects or functions.
 *
 * @param value - Candidate value from pattern matching.
 * @returns `true` when property access and `in` checks are valid.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#object-semantics
 */
export function isObject(value: unknown): value is IndexableObject {
  return (typeof value === 'object' && value !== null) || typeof value === 'function'
}

/**
 * Narrows unknown values to plain record-like objects.
 *
 * Record patterns intentionally reject arrays and class instances. Objects with
 * `Object.prototype` or `null` prototypes are accepted.
 *
 * @param value - Candidate value for `P.record(...)` or `P.nonEmptyRecord(...)`.
 * @returns `true` when `value` has plain record semantics.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#object-semantics
 */
export function isPlainRecord(value: unknown): value is IndexableObject {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const prototype: unknown = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

/**
 * Detects internal pattern helper objects created by the `P` namespace.
 *
 * @param value - Candidate pattern or literal value.
 * @returns `true` when `value` carries the internal pattern token.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/reference/patterns.md
 */
export function isPattern(value: unknown): value is BuiltInPattern {
  return (
    isObject(value) &&
    Object.hasOwn(value, PATTERN_TOKEN) &&
    Object.hasOwn(value, PATTERN_MATCHER) &&
    typeof value[PATTERN_MATCHER] === 'function'
  )
}

/** Detects built-in pattern helper objects carrying a pattern-owned runtime matcher. */
export function isMatchablePattern(
  value: IndexableObject,
): value is IndexableObject & BuiltInPattern & PatternWithMatcher {
  return (
    Object.hasOwn(value, PATTERN_TOKEN) &&
    Object.hasOwn(value, PATTERN_MATCHER) &&
    typeof value[PATTERN_MATCHER] === 'function'
  )
}

/**
 * Reads all own keys from an object pattern, including non-enumerable and symbol keys.
 *
 * Object pattern definitions are developer-authored matcher structures, so all
 * own keys participate in the pattern even though runtime record values use only
 * enumerable keys.
 *
 * @param pattern - Object pattern to inspect.
 * @returns Own string and symbol keys from the pattern.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#object-semantics
 */
export function ownPatternKeys(pattern: object): PropertyKey[] {
  const stringKeys = Object.getOwnPropertyNames(pattern)
  const symbolKeys = Object.getOwnPropertySymbols(pattern)
  if (symbolKeys.length === 0) return stringKeys

  const keys: PropertyKey[] = stringKeys
  for (let index = 0; index < symbolKeys.length; index += 1) {
    const symbolKey = symbolKeys[index]
    if (symbolKey !== undefined) keys.push(symbolKey)
  }
  return keys
}

/**
 * Reads one property from an already narrowed object.
 *
 * @param value - Object or function value being inspected.
 * @param key - Property key to read.
 * @returns Property value at `key`.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#object-semantics
 */
export function readProperty(value: IndexableObject, key: PropertyKey): unknown {
  return value[key]
}
