import type {
  ArrayPattern,
  DatePattern,
  ExcludePattern,
  FalsyPattern,
  FinitePattern,
  IntegerPattern,
  IntersectionPattern,
  LiteralPattern,
  NanPattern,
  OptionalPattern,
  RegexPattern,
  TemporalPattern,
  TemporalPatternKind,
  TruthyPattern,
  UnionPattern,
} from './pattern-core.js'
import type {
  BuiltInPattern,
  CollectPattern,
  EntryMapPattern,
  ExactPattern,
  GuardPattern,
  HomogeneousMapPattern,
  NonEmptyArrayPattern,
  NonEmptyRecordPattern,
  RecordPattern,
  RestPattern,
  SetPattern,
  TuplePattern,
} from './pattern-collections.js'
import type {
  CoveredFalsy,
  CoveredFinite,
  CoveredInteger,
  CoveredNan,
  CoveredTruthy,
  IsUnsafe,
} from './pattern-utilities.js'
import type { InferTuplePattern, MatchedValue } from './pattern-inference.js'
import type {
  CoveredHomogeneousMap,
  CoveredLiteral,
  CoveredRecord,
  CoveredSet,
  HasLeadingOptionalTupleItem,
  OptionalTupleItem,
  TupleCompatible,
} from './collection-inference.js'
import type { CoveredExactValue, CoveredObject, RemainingAfterObjectPattern } from './object-coverage.js'
import type { CoveredTuple, RemainingAfterTuplePattern } from './tuple-coverage.js'

export type AllItemsCovered<TValue, TPattern> = [TValue] extends [CoveredValue<TValue, TPattern>] ? true : false

export type CoveredIntersection<TValue, TPatterns extends readonly unknown[]> = TPatterns extends readonly []
  ? TValue
  : TPatterns extends readonly [infer THead, ...infer TTail]
    ? CoveredIntersection<CoveredValue<TValue, THead>, TTail>
    : never

export type CoveredVariant<TValue, TPattern> = TPattern extends unknown
  ? TPattern extends ExactPattern<infer TInner>
    ? CoveredExactValue<TValue, TInner>
    : CoveredValue<TValue, TPattern>
  : never

/**
 * Removes cases covered by one pattern from an input union for exhaustiveness checks.
 *
 * @typeParam TValue - Union before the branch.
 * @typeParam TPattern - Pattern handled by the branch.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/getting-started.md#close-the-match
 */
export type RemainingAfterPattern<TValue, TPattern> = TValue extends unknown
  ? [TValue] extends [CoveredVariant<TValue, TPattern>]
    ? never
    : RemainingAfterUncoveredPattern<TValue, TPattern>
  : never

export type RemainingAfterUncoveredPattern<TValue, TPattern> = TPattern extends BuiltInPattern
  ? TPattern extends TuplePattern<infer TItems>
    ? RemainingAfterTuplePattern<TValue, TItems>
    : TValue
  : TPattern extends readonly unknown[]
    ? RemainingAfterTuplePattern<TValue, TPattern>
    : TPattern extends object
      ? RemainingAfterObjectPattern<TValue, TPattern>
      : TValue

/**
 * Removes cases covered by multiple alternative patterns from an input union.
 *
 * @typeParam TValue - Union before the branch.
 * @typeParam TPatterns - Pattern union handled by the branch.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/getting-started.md#close-the-match
 */
export type RemainingAfterPatterns<TValue, TPatterns> = RemainingAfterPattern<TValue, TPatterns>

export type CoveredValue<TValue, TPattern> =
  TPattern extends GuardPattern<unknown, false>
    ? never
    : TPattern extends RestPattern<unknown>
      ? never
      : TPattern extends NanPattern
        ? CoveredNan<TValue>
        : TPattern extends FinitePattern
          ? CoveredFinite<TValue>
          : TPattern extends IntegerPattern
            ? CoveredInteger<TValue>
            : TPattern extends RegexPattern
              ? never
              : TPattern extends DatePattern
                ? never
                : TPattern extends TemporalPattern<TemporalPatternKind>
                  ? never
                  : TPattern extends LiteralPattern<infer TLiteral>
                    ? CoveredLiteral<TValue, TLiteral>
                    : TPattern extends UnionPattern<infer TPatterns>
                      ? CoveredValue<TValue, TPatterns[number]>
                      : TPattern extends IntersectionPattern<infer TPatterns>
                        ? CoveredIntersection<TValue, TPatterns>
                        : TPattern extends ExcludePattern<infer TInner>
                          ? CoveredExclude<TValue, TInner>
                          : TPattern extends OptionalPattern<infer TInner>
                            ? CoveredValue<TValue, TInner> | Extract<TValue, undefined>
                            : TPattern extends FalsyPattern
                              ? CoveredFalsy<TValue>
                              : TPattern extends TruthyPattern
                                ? CoveredTruthy<TValue>
                                : TPattern extends ArrayPattern<infer TItem>
                                  ? CoveredArray<TValue, TItem>
                                  : TPattern extends NonEmptyArrayPattern<infer TItem>
                                    ? CoveredNonEmptyArray<TValue, TItem>
                                    : TPattern extends TuplePattern<infer TItems>
                                      ? CoveredTuple<TValue, TItems>
                                      : TPattern extends ExactPattern<infer TInner>
                                        ? CoveredExactValue<TValue, TInner>
                                        : TPattern extends RecordPattern<infer TKey, infer TValuePattern>
                                          ? CoveredRecord<TValue, TKey, TValuePattern>
                                          : TPattern extends NonEmptyRecordPattern<unknown, unknown>
                                            ? never
                                            : TPattern extends HomogeneousMapPattern<infer TKey, infer TMapValue>
                                              ? CoveredHomogeneousMap<TValue, TKey, TMapValue>
                                              : TPattern extends EntryMapPattern<unknown>
                                                ? never
                                                : TPattern extends SetPattern<infer TPatterns, infer TMode>
                                                  ? CoveredSet<TValue, TPatterns, TMode>
                                                  : TPattern extends CollectPattern<PropertyKey, infer TInner>
                                                    ? CoveredValue<TValue, TInner>
                                                    : TPattern extends readonly unknown[]
                                                      ? CoveredTuple<TValue, TPattern>
                                                      : TPattern extends BuiltInPattern
                                                        ? MatchedValue<TValue, TPattern>
                                                        : TPattern extends object
                                                          ? CoveredObject<TValue, TPattern>
                                                          : MatchedValue<TValue, TPattern>

export type CoveredExclude<TValue, TPattern> = TValue extends unknown
  ? [MatchedValue<TValue, TPattern>] extends [never]
    ? TValue
    : [TValue] extends [CoveredValue<TValue, TPattern>]
      ? never
      : never
  : never

export type MutableArray<T> = T[]
export type ReadonlyArrayOf<T> = readonly T[]

export type ArrayOutput<TValue, TItem> = TValue extends unknown[] ? MutableArray<TItem> : ReadonlyArrayOf<TItem>

export type NonEmptyArrayOutput<TValue, TItem> = TValue extends unknown[]
  ? [TItem, ...TItem[]]
  : readonly [TItem, ...TItem[]]

export type EveryKnownArrayItemMatches<TArray extends readonly unknown[], TItemPattern> = TArray extends readonly [
  infer THead,
  ...infer TTail,
]
  ? [MatchedValue<THead, TItemPattern>] extends [never]
    ? false
    : EveryKnownArrayItemMatches<TTail, TItemPattern>
  : true

export type MatchedArray<TValue, TItemPattern> =
  Extract<TValue, readonly unknown[]> extends infer TArray
    ? TArray extends readonly (infer TItem)[]
      ? number extends TArray['length']
        ? [MatchedValue<TItem, TItemPattern>] extends [never]
          ? never
          : ArrayOutput<TArray, MatchedValue<TItem, TItemPattern>>
        : EveryKnownArrayItemMatches<TArray, TItemPattern> extends true
          ? TArray
          : never
      : never
    : never

export type MatchedNonEmptyArray<TValue, TItemPattern> =
  Extract<TValue, readonly unknown[]> extends infer TArray
    ? TArray extends readonly []
      ? never
      : TArray extends readonly (infer TItem)[]
        ? number extends TArray['length']
          ? [MatchedValue<TItem, TItemPattern>] extends [never]
            ? never
            : NonEmptyArrayOutput<TArray, MatchedValue<TItem, TItemPattern>>
          : EveryKnownArrayItemMatches<TArray, TItemPattern> extends true
            ? TArray
            : never
        : never
    : never

export type CoveredArray<TValue, TItemPattern> =
  Extract<TValue, readonly unknown[]> extends infer TArray
    ? TArray extends readonly (infer TItem)[]
      ? number extends TArray['length']
        ? AllItemsCovered<TItem, TItemPattern> extends true
          ? TArray
          : never
        : EveryKnownArrayItemMatches<TArray, TItemPattern> extends true
          ? TArray
          : never
      : never
    : never

export type CoveredNonEmptyArray<TValue, TItemPattern> =
  Extract<TValue, readonly unknown[]> extends infer TArray
    ? TArray extends readonly unknown[]
      ? TArray extends readonly []
        ? never
        : number extends TArray['length']
          ? never
          : TArray extends readonly (infer TItem)[]
            ? AllItemsCovered<TItem, TItemPattern> extends true
              ? TArray
              : never
            : never
      : never
    : never

export type RefineTupleRest<
  TArray extends readonly unknown[],
  TRest,
  TAcc extends readonly unknown[] = [],
> = TArray extends readonly []
  ? TAcc
  : TArray extends readonly [infer VHead, ...infer VTail]
    ? RefineTupleRest<VTail, TRest, [...TAcc, MatchedValue<VHead, TRest>]>
    : HasLeadingOptionalTupleItem<TArray> extends true
      ? TArray extends readonly [(infer VHead)?, ...infer VTail]
        ? [MatchedValue<OptionalTupleItem<VHead>, TRest>] extends [never]
          ? TAcc
          : RefineTupleRest<VTail, TRest, [...TAcc, MatchedValue<OptionalTupleItem<VHead>, TRest>?]>
        : TAcc
      : number extends TArray['length']
        ? [...TAcc, ...MatchedValue<TArray[number], TRest>[]]
        : TAcc

export type RefineTupleItems<
  TArray extends readonly unknown[],
  TPatterns extends readonly unknown[],
  TAcc extends readonly unknown[] = [],
> = TPatterns extends readonly [infer PHead, ...infer PTail]
  ? PHead extends RestPattern<infer TRest>
    ? [...TAcc, ...RefineTupleRest<TArray, TRest>]
    : TArray extends readonly [infer VHead, ...infer VTail]
      ? RefineTupleItems<VTail, PTail, [...TAcc, MatchedValue<VHead, PHead>]>
      : HasLeadingOptionalTupleItem<TArray> extends true
        ? TArray extends readonly [(infer VHead)?, ...infer VTail]
          ? RefineTupleItems<VTail, PTail, [...TAcc, MatchedValue<OptionalTupleItem<VHead>, PHead>]>
          : TAcc
        : TAcc
  : TAcc

export type TupleMatchOutput<
  TSource extends readonly unknown[],
  TItems extends readonly unknown[],
> = TSource extends unknown[] ? [...TItems] : readonly [...TItems]

export type MatchedTuple<TValue, TPatterns extends readonly unknown[]> =
  Extract<TValue, readonly unknown[]> extends infer TArray
    ? TArray extends readonly unknown[]
      ? TupleCompatible<TArray, TPatterns> extends true
        ? number extends TArray['length']
          ? TArray
          : TupleMatchOutput<TArray, RefineTupleItems<TArray, TPatterns>>
        : IsUnsafe<TArray> extends true
          ? InferTuplePattern<TPatterns>
          : never
      : never
    : never
