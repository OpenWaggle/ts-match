import { freezePattern } from './base.js'
import { PATTERN_MATCHER, PATTERN_TOKEN } from './token.js'
import { repeatedOptions, type MatchOptions, type PatternMatcher, type PatternMatchFn } from '../runtime/core.js'
import {
  checkpointSelection,
  cloneSelection,
  commitSelection,
  restoreSelection,
  type SelectionState,
} from '../runtime/selection.js'
import {
  ensureCollectedArrays,
  isValidatedContainer,
  markValidatedContainer,
  validateContainerPattern,
} from '../runtime/selection-rules.js'
import { captureUndefinedSelections } from '../runtime/undefined-captures.js'
import type {
  ArrayPattern,
  BuiltInPattern,
  ExcludePattern,
  ExcludePatternArgument,
  IntersectionPattern,
  NonEmptyArrayPattern,
  OptionalPattern,
  PatternStructureArgument,
  Primitive,
  RepeatedPatternArgument,
  UnionPattern,
} from '../types/index.js'
import type { PatternListArgument } from './arguments.js'

const matchUnionPattern: PatternMatchFn = (matcher, value, pattern: BuiltInPattern, selection, options) => {
  if (pattern[PATTERN_TOKEN] !== 'union') return false
  for (let index = 0; index < pattern.patterns.length; index += 1) {
    const option = pattern.patterns[index]
    if (!selection) {
      if (matcher(value, option, undefined, options)) return true
      continue
    }

    const branchSelection = cloneSelection(selection)
    if (matcher(value, option, branchSelection, options)) {
      commitSelection(selection, branchSelection)
      return true
    }
  }
  return false
}

const matchIntersectionPattern: PatternMatchFn = (matcher, value, pattern: BuiltInPattern, selection, options) => {
  if (pattern[PATTERN_TOKEN] !== 'intersection') return false
  if (!selection) {
    for (let index = 0; index < pattern.patterns.length; index += 1) {
      if (!matcher(value, pattern.patterns[index], undefined, options)) return false
    }
    return true
  }

  const checkpoint = checkpointSelection(selection)
  for (let index = 0; index < pattern.patterns.length; index += 1) {
    if (!matcher(value, pattern.patterns[index], selection, options)) {
      restoreSelection(selection, checkpoint)
      return false
    }
  }
  return true
}

const matchExcludePattern: PatternMatchFn = (matcher, value, pattern: BuiltInPattern, _selection, options) => {
  if (pattern[PATTERN_TOKEN] !== 'exclude') return false
  if (!isValidatedContainer(pattern)) {
    validateContainerPattern(pattern)
    markValidatedContainer(pattern)
  }
  return !matcher(value, pattern.pattern, undefined, options)
}

const matchOptionalPattern: PatternMatchFn = (matcher, value, pattern: BuiltInPattern, selection, options) => {
  if (pattern[PATTERN_TOKEN] !== 'optional') return false
  if (value !== undefined) return matcher(value, pattern.pattern, selection, options)
  if (selection) captureUndefinedSelections(pattern.pattern, selection, options)
  return true
}

function matchArrayItems(
  matcher: PatternMatcher,
  value: unknown,
  itemPattern: unknown,
  requireNonEmpty: boolean,
  selection: SelectionState | undefined,
  options: MatchOptions,
) {
  if (!Array.isArray(value) || (requireNonEmpty && value.length === 0)) return false
  const itemOptions = repeatedOptions(options)
  for (let index = 0; index < value.length; index += 1) {
    if (!matcher(value[index], itemPattern, selection, itemOptions)) return false
  }
  if (selection) ensureCollectedArrays(selection, itemPattern)
  return true
}

const matchArrayPattern: PatternMatchFn = (matcher, value, pattern: BuiltInPattern, selection, options) => {
  if (pattern[PATTERN_TOKEN] !== 'array') return false
  if (!isValidatedContainer(pattern)) {
    validateContainerPattern(pattern)
    markValidatedContainer(pattern)
  }
  return matchArrayItems(matcher, value, pattern.item, false, selection, options)
}

const matchNonEmptyArrayPattern: PatternMatchFn = (matcher, value, pattern: BuiltInPattern, selection, options) => {
  if (pattern[PATTERN_TOKEN] !== 'non-empty-array') return false
  if (!isValidatedContainer(pattern)) {
    validateContainerPattern(pattern)
    markValidatedContainer(pattern)
  }
  return matchArrayItems(matcher, value, pattern.item, true, selection, options)
}

/**
 * Matches when any supplied pattern matches.
 *
 * Use `P.union(...)` to express one or more alternatives inside a single
 * structural pattern rather than adding separate branches. Each argument must be
 * a valid public pattern, literal pattern, object pattern, array pattern, or
 * tuple pattern.
 *
 * @param patterns - One or more alternative patterns tested from left to right.
 * @returns A frozen union pattern helper.
 * @example
 * ```ts
 * match(value).with(P.union('draft', 'queued'), () => 'pending').otherwise(() => 'done')
 * ```
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/reference/patterns.md
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#pattern-helpers
 */
export function pUnion<const TPattern extends Primitive>(
  ...patterns: readonly [TPattern, ...TPattern[]]
): UnionPattern<readonly [TPattern, ...TPattern[]]>
export function pUnion<const TPatterns extends readonly [unknown, ...unknown[]]>(
  ...patterns: PatternListArgument<TPatterns>
): UnionPattern<TPatterns>
export function pUnion(...patterns: readonly [unknown, ...unknown[]]): UnionPattern<readonly [unknown, ...unknown[]]> {
  if (patterns.length === 0) throw new TypeError('P.union(...) requires at least one pattern.')
  return freezePattern({
    [PATTERN_TOKEN]: 'union',
    [PATTERN_MATCHER]: matchUnionPattern,
    patterns: Object.freeze([...patterns]),
  })
}

/**
 * Matches when every supplied pattern matches the same value.
 *
 * Use `P.intersection(...)` to compose reusable structural shapes, combine a
 * structural pattern with a `P.when(...)` refinement, or intersect multiple
 * constraints on one value. Captures from constituent patterns are committed
 * only when every pattern matches.
 *
 * @param patterns - One or more patterns that must all match the same value.
 * @returns A frozen intersection pattern helper.
 * @example
 * ```ts
 * const hasId = { id: P.string }
 * const isActive = { active: true }
 * match(value).with(P.intersection(hasId, isActive), (item) => item.id).otherwise(() => null)
 * ```
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/reference/patterns.md
 */
export function pIntersection<const TPatterns extends readonly [unknown, ...unknown[]]>(
  ...patterns: PatternListArgument<TPatterns>
): IntersectionPattern<TPatterns>
export function pIntersection(
  ...patterns: readonly [unknown, ...unknown[]]
): IntersectionPattern<readonly [unknown, ...unknown[]]> {
  if (patterns.length === 0) throw new TypeError('P.intersection(...) requires at least one pattern.')
  return freezePattern({
    [PATTERN_TOKEN]: 'intersection',
    [PATTERN_MATCHER]: matchIntersectionPattern,
    patterns: Object.freeze([...patterns]),
  })
}

/**
 * Matches values that do not match the supplied pattern.
 *
 * Use this for exclusion branches such as "anything except archived". Selection
 * helpers are not allowed inside exclusions because no positive match payload is
 * available to capture.
 *
 * @param pattern - Pattern to reject.
 * @returns A frozen exclusion pattern helper.
 * @example
 * ```ts
 * match(status).with(P.exclude('archived'), () => 'active').otherwise(() => 'archived')
 * ```
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/reference/patterns.md
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#pattern-helpers
 */
export function pExclude<const TPattern>(
  pattern: TPattern & ExcludePatternArgument<TPattern>,
): ExcludePattern<TPattern> {
  return freezePattern({ [PATTERN_TOKEN]: 'exclude', [PATTERN_MATCHER]: matchExcludePattern, pattern })
}

/**
 * Accepts `undefined` values and missing object properties for a nested pattern.
 *
 * Use this inside object patterns when a property is optional, or as a direct
 * value pattern when `undefined` should be accepted in addition to the nested
 * pattern. When the property is absent, nested selections capture `undefined`.
 *
 * @param pattern - Pattern to apply when the value or property is present.
 * @returns A frozen optional pattern helper.
 * @example
 * ```ts
 * match(value).with({ name: P.optional(P.string) }, (user) => user.name).otherwise(() => undefined)
 * ```
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/structural-patterns.md#objects
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#object-semantics
 */
export function pOptional<const TPattern>(
  pattern: TPattern & PatternStructureArgument<TPattern, true>,
): OptionalPattern<TPattern> {
  return freezePattern({ [PATTERN_TOKEN]: 'optional', [PATTERN_MATCHER]: matchOptionalPattern, pattern })
}

/**
 * Matches arrays whose every item matches the supplied pattern.
 *
 * The value must be an array. Empty arrays match because every item satisfies the
 * item pattern vacuously. `P.select(...)` is intentionally not supported inside
 * repeated array item patterns because multiple captures would be ambiguous.
 *
 * @param item - Pattern required for every array item.
 * @returns A frozen repeated-array pattern helper.
 * @example
 * ```ts
 * match(value).with(P.array(P.string), (items) => items.join(',')).otherwise(() => '')
 * ```
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/structural-patterns.md#tuples-and-arrays
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#arraytuple-semantics
 */
export function pArray<const TPattern>(
  item: TPattern & RepeatedPatternArgument<TPattern, 'P.array'>,
): ArrayPattern<TPattern> {
  return freezePattern({ [PATTERN_TOKEN]: 'array', [PATTERN_MATCHER]: matchArrayPattern, item })
}

/**
 * Matches non-empty arrays whose every item matches the supplied pattern.
 *
 * Use this when at least one item is required. Like `P.array`, selections inside
 * the repeated item pattern are rejected to avoid ambiguous multi-item captures.
 *
 * @param item - Pattern required for every array item.
 * @returns A frozen non-empty-array pattern helper.
 * @example
 * ```ts
 * match(value).with(P.nonEmptyArray(P.number), ([first]) => first).otherwise(() => 0)
 * ```
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/structural-patterns.md#tuples-and-arrays
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#arraytuple-semantics
 */
export function pNonEmptyArray<const TPattern>(
  item: TPattern & RepeatedPatternArgument<TPattern, 'P.nonEmptyArray'>,
): NonEmptyArrayPattern<TPattern> {
  return freezePattern({ [PATTERN_TOKEN]: 'non-empty-array', [PATTERN_MATCHER]: matchNonEmptyArrayPattern, item })
}
