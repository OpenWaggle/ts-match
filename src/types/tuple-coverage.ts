import type { RestPattern } from './pattern-collections.js'
import type { IsUnsafe } from './pattern-utilities.js'
import type { InferTuplePattern } from './pattern-inference.js'
import type { HasLeadingOptionalTupleItem, OptionalTupleItem, TupleCompatible } from './collection-inference.js'
import type { AllItemsCovered, RemainingAfterPattern } from './pattern-coverage.js'

/**
 * Array members of `TValue` that a tuple pattern covers completely.
 *
 * A member is covered only when the pattern matches every value of it: each
 * position covers its whole element type, the lengths agree, and only a trailing
 * `P.rest(...)` may cover a variable-length part. A literal at a position covers
 * only that value, so `['x']` does not cover `string[]` and `[1, 'a']` does not
 * cover `[number, string]`.
 */
export type CoveredTuple<TValue, TPatterns extends readonly unknown[]> =
  Extract<TValue, readonly unknown[]> extends infer TArray
    ? TArray extends readonly unknown[]
      ? TupleCovers<TArray, TPatterns> extends true
        ? TArray
        : IsUnsafe<TArray> extends true
          ? InferTuplePattern<TPatterns>
          : never
      : never
    : never

export type TupleRestCovers<TArray extends readonly unknown[], TRest> = TArray extends readonly []
  ? true
  : TArray extends readonly [infer VHead, ...infer VTail]
    ? AllItemsCovered<VHead, TRest> extends true
      ? TupleRestCovers<VTail, TRest>
      : false
    : HasLeadingOptionalTupleItem<TArray> extends true
      ? TArray extends readonly [(infer VHead)?, ...infer VTail]
        ? AllItemsCovered<OptionalTupleItem<VHead>, TRest> extends true
          ? TupleRestCovers<VTail, TRest>
          : false
        : false
      : number extends TArray['length']
        ? AllItemsCovered<TArray[number], TRest>
        : false

export type TupleCovers<
  TArray extends readonly unknown[],
  TPatterns extends readonly unknown[],
> = TPatterns extends readonly [infer THead, ...infer TTail]
  ? THead extends RestPattern<infer TRest>
    ? TTail extends readonly []
      ? TupleRestCovers<TArray, TRest>
      : false
    : TArray extends readonly [infer VHead, ...infer VTail]
      ? AllItemsCovered<VHead, THead> extends true
        ? TupleCovers<VTail, TTail>
        : false
      : false
  : TArray extends readonly []
    ? true
    : false

/**
 * What is left of one fixed-length tuple member after a tuple pattern that does
 * not cover it: one tuple per position, with that position narrowed to what the
 * pattern leaves there and the other positions kept whole. Variable-length
 * arrays, `P.rest(...)` patterns and length mismatches keep the member whole.
 */
export type RemainingAfterTuplePattern<TValue, TPatterns extends readonly unknown[]> = TValue extends readonly unknown[]
  ? number extends TValue['length']
    ? TPatterns extends readonly []
      ? NonEmptyArrayRemaining<TValue>
      : TValue
    : TupleCompatible<TValue, TPatterns> extends true
      ? TupleFailureUnion<TValue, TValue, TPatterns>
      : TValue
  : TValue

/**
 * What is left of a variable-length array after the empty tuple pattern `[]`:
 * the same array with at least one item, so a later `[head, P.rest(...)]` can
 * cover it. Arrays with a fixed leading part cannot be empty and stay whole.
 */
export type NonEmptyArrayRemaining<TArray extends readonly unknown[]> = TArray extends readonly [unknown, ...unknown[]]
  ? TArray
  : TArray extends unknown[]
    ? [TArray[number], ...TArray[number][]]
    : readonly [TArray[number], ...TArray[number][]]

export type TupleFailureUnion<
  TOriginal extends readonly unknown[],
  TItems extends readonly unknown[],
  TPatterns extends readonly unknown[],
  TPrefix extends readonly unknown[] = [],
  TFailures = never,
> = TItems extends readonly [infer VHead, ...infer VTail]
  ? TPatterns extends readonly [infer PHead, ...infer PTail]
    ? PHead extends RestPattern<unknown>
      ? TOriginal
      : TupleFailureUnion<
          TOriginal,
          VTail,
          PTail,
          [...TPrefix, VHead],
          TFailures | TupleWithItem<TOriginal, TPrefix, RemainingAfterPattern<VHead, PHead>, VTail>
        >
    : TOriginal
  : TItems extends readonly []
    ? TPatterns extends readonly []
      ? TFailures
      : TOriginal
    : TItems extends readonly [(infer VHead)?, ...infer VTail]
      ? TPatterns extends readonly []
        ? TFailures | TupleWithItem<TOriginal, TPrefix, OptionalTupleItem<VHead>, VTail>
        : TPatterns extends readonly [infer PHead, ...infer PTail]
          ? PHead extends RestPattern<unknown>
            ? TOriginal
            : TupleFailureUnion<
                TOriginal,
                VTail,
                PTail,
                [...TPrefix, OptionalTupleItem<VHead>],
                | TFailures
                | TupleOf<TOriginal, TPrefix>
                | TupleWithItem<TOriginal, TPrefix, RemainingAfterPattern<OptionalTupleItem<VHead>, PHead>, VTail>
              >
          : TOriginal
      : TOriginal

export type TupleOf<
  TOriginal extends readonly unknown[],
  TItems extends readonly unknown[],
> = TOriginal extends unknown[] ? [...TItems] : readonly [...TItems]

export type TupleWithItem<
  TOriginal extends readonly unknown[],
  TPrefix extends readonly unknown[],
  TItem,
  TTail extends readonly unknown[],
> = [TItem] extends [never]
  ? never
  : TOriginal extends unknown[]
    ? [...TPrefix, TItem, ...TTail]
    : readonly [...TPrefix, TItem, ...TTail]
