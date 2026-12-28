import { freezePattern } from './base.js'
import { PATTERN_MATCHER, PATTERN_TOKEN } from './token.js'
import { exactOptions, type PatternMatchFn } from '../runtime/core.js'
import { matchTuple } from '../runtime/object-structures.js'
import type {
  BuiltInPattern,
  ExactPattern,
  PatternStructureArgument,
  RestPattern,
  TuplePattern,
  TuplePatternArgument,
} from '../types/index.js'

const matchTuplePattern: PatternMatchFn = (matcher, value, pattern: BuiltInPattern, selection, options) =>
  pattern[PATTERN_TOKEN] === 'tuple' && matchTuple(matcher, value, pattern.items, selection, options)

const matchRestPattern: PatternMatchFn = () => {
  throw new TypeError('P.rest(pattern) can only be used inside tuple patterns.')
}

const matchExactPattern: PatternMatchFn = (matcher, value, pattern: BuiltInPattern, selection, options) =>
  pattern[PATTERN_TOKEN] === 'exact' && matcher(value, pattern.pattern, selection, exactOptions(options))

/**
 * Matches arrays against positional tuple item patterns.
 *
 * Pass a readonly tuple of item patterns. Use `P.rest(pattern)` only as the final
 * tuple item to match a variable-length suffix. The runtime value must satisfy
 * every positional pattern and the tuple length rules.
 *
 * @param items - Ordered tuple item patterns.
 * @returns A frozen tuple pattern helper.
 * @example
 * ```ts
 * match(value).with(P.tuple([P.string, P.number]), ([name, count]) => count)
 * ```
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/structural-patterns.md#tuples-and-arrays
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#arraytuple-semantics
 */
export function pTuple<const TPatterns extends readonly unknown[]>(
  items: TPatterns & TuplePatternArgument<TPatterns>,
): TuplePattern<Readonly<TPatterns>>
export function pTuple(items: readonly unknown[]): TuplePattern<readonly unknown[]> {
  return freezePattern({
    [PATTERN_TOKEN]: 'tuple',
    [PATTERN_MATCHER]: matchTuplePattern,
    items: Object.freeze([...items]),
  })
}

/**
 * Matches the remaining items in a tuple pattern.
 *
 * `P.rest(pattern)` is valid only as the final item inside `P.tuple([...])`. It
 * requires every remaining runtime array item to match the supplied pattern.
 *
 * @param item - Pattern required for each remaining tuple item.
 * @returns A frozen tuple-rest pattern helper.
 * @throws {TypeError} When used outside a tuple or before the final tuple item.
 * @example
 * ```ts
 * match(value).with(P.tuple([P.string, P.rest(P.number)]), ([head]) => head)
 * ```
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/structural-patterns.md#tuples-and-arrays
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#arraytuple-semantics
 */
export function pRest<const TPattern>(
  item: TPattern & PatternStructureArgument<TPattern, true>,
): RestPattern<TPattern> {
  return freezePattern({ [PATTERN_TOKEN]: 'rest', [PATTERN_MATCHER]: matchRestPattern, item })
}

/**
 * Matches a pattern while rejecting supported extra object keys or collection
 * entries.
 *
 * Use `P.exact(...)` when a branch should accept only the keys listed in a
 * nested object pattern or only the entries/values consumed by required
 * `P.map(...)` / `P.set(...)` patterns. Homogeneous Map/Set patterns already
 * check every runtime entry/value, so exactness adds no extra constraint there.
 *
 * @param pattern - Object, collection, or pattern structure to match exactly.
 * @returns A frozen exact pattern helper.
 * @example
 * ```ts
 * match(value).with(P.exact({ type: 'ready' }), () => 'ready').otherwise(() => 'other')
 * ```
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/structural-patterns.md#objects
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/structural-patterns.md#map-and-set
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/design.md#object-semantics
 */
export function pExact<const TPattern>(
  pattern: TPattern & PatternStructureArgument<TPattern, true>,
): ExactPattern<TPattern> {
  return freezePattern({ [PATTERN_TOKEN]: 'exact', [PATTERN_MATCHER]: matchExactPattern, pattern })
}
