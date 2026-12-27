import type { GROUP_TOKEN } from '../group/token.js'
import type { Discriminant, OptionalPattern, Primitive, UnionPattern } from './pattern-core.js'
import type { BuiltInPattern, PatternKey, PatternValueAtKey } from './pattern-collections.js'

export type OptionalSelectionPayload<TPayload> = [TPayload] extends [never]
  ? never
  : TPayload extends object
    ? { [K in keyof TPayload]: TPayload[K] | undefined }
    : TPayload | undefined

export type MergeSelectPayloads<TLeft, TRight> = [TLeft] extends [never]
  ? TRight
  : [TRight] extends [never]
    ? TLeft
    : TLeft extends unknown
      ? TRight extends unknown
        ? TLeft extends object
          ? TRight extends object
            ? Simplify<TLeft & TRight>
            : TLeft
          : TLeft
        : never
      : never

export type HasDirectUnion<TPatterns extends readonly unknown[]> =
  Extract<TPatterns[number], UnionPattern<readonly unknown[]>> extends never ? false : true

export type ExpandIntersectionMembers<TPatterns extends readonly unknown[]> = TPatterns extends readonly []
  ? readonly []
  : TPatterns extends readonly [infer THead, ...infer TTail]
    ? (THead extends UnionPattern<infer TOptions> ? TOptions[number] : THead) extends infer TMember
      ? TMember extends unknown
        ? ExpandIntersectionMembers<TTail> extends infer TRest extends readonly unknown[]
          ? readonly [TMember, ...TRest]
          : never
        : never
      : never
    : TPatterns

export type IsPlainObjectPattern<TPattern> = TPattern extends BuiltInPattern | readonly unknown[]
  ? false
  : TPattern extends (...args: never[]) => unknown
    ? false
    : TPattern extends object
      ? true
      : false

export type AllPlainObjectPatterns<TPatterns extends readonly unknown[]> = TPatterns extends readonly []
  ? true
  : TPatterns extends readonly [infer THead, ...infer TTail]
    ? IsPlainObjectPattern<THead> extends true
      ? AllPlainObjectPatterns<TTail>
      : false
    : false

type SuggestionDepth = readonly [never, 0, 1, 2, 3]

type ObjectPatternSuggestionAt<TValue, TDepth extends number> = {
  readonly [K in PatternKey<TValue>]?: MatchPatternSuggestionAt<PatternValueAtKey<TValue, K>, SuggestionDepth[TDepth]>
}

type ArrayPatternSuggestionAt<TValue, TDepth extends number> = TValue extends readonly unknown[]
  ? number extends TValue['length']
    ? [] extends TValue
      ? Required<TValue> extends readonly [unknown, ...unknown[]]
        ? { readonly [K in keyof TValue]: MatchPatternSuggestionAt<TValue[K], SuggestionDepth[TDepth]> }
        : readonly MatchPatternSuggestionAt<TValue[number], SuggestionDepth[TDepth]>[]
      : { readonly [K in keyof TValue]: MatchPatternSuggestionAt<TValue[K], SuggestionDepth[TDepth]> }
    : { readonly [K in keyof TValue]: MatchPatternSuggestionAt<TValue[K], SuggestionDepth[TDepth]> }
  : never

type MatchPatternSuggestionAt<TValue, TDepth extends number> = [TDepth] extends [never]
  ? never
  : IsUnsafe<TValue> extends true
    ? never
    :
        | Extract<TValue, Primitive>
        | ArrayPatternSuggestionAt<TValue, TDepth>
        | (TValue extends readonly unknown[]
            ? never
            : TValue extends object
              ? ObjectPatternSuggestionAt<TValue, TDepth>
              : never)

export type ObjectPatternSuggestion<TValue> = ObjectPatternSuggestionAt<TValue, 4>

export type ArrayPatternSuggestion<TValue> = ArrayPatternSuggestionAt<TValue, 4>

/**
 * Autocomplete-friendly structural pattern shape accepted by `match(...).with(...)`.
 *
 * This excludes `P.*` helper object internals so object-literal completions show
 * user value keys instead of helper implementation fields. The public matcher
 * overloads still accept helpers through the normal validation fallback.
 *
 * @typeParam TValue - Value type currently remaining in a match chain.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/getting-started.md#match-a-value
 */
export type MatchPatternSuggestion<TValue> = MatchPatternSuggestionAt<TValue, 4>

/**
 * Object entry created by `group(...)` for grouped `matchBy(...).cases(...)` handling.
 *
 * @typeParam TTags - Tags covered by the grouped handler.
 * @typeParam THandler - Handler invoked when one of the grouped tags matches.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/match-by.md#group-tags-in-a-callback
 */
export interface GroupEntry<TTags extends readonly Discriminant[], THandler> {
  readonly [GROUP_TOKEN]: true
  readonly tags: TTags
  readonly handler: THandler
}

/** Tuple entry form `[tag, handler]` accepted by `matchBy(...).cases(...)`. */
export type CaseEntry<TTag extends Discriminant, THandler> = readonly [TTag, THandler]
/** Tuple entry form `[[tags], handler]` accepted by `matchBy(...).cases(...)`. */
export type GroupedCaseEntry<TTags extends readonly Discriminant[], THandler> = readonly [TTags, THandler]
/** Any grouped-case entry shape accepted by `matchBy(...).cases(...)`. */
export type CasesEntry<THandler> =
  | CaseEntry<Discriminant, THandler>
  | GroupedCaseEntry<readonly Discriminant[], THandler>
  | GroupEntry<readonly Discriminant[], THandler>

export type IsAny<T> = 0 extends 1 & T ? true : false
export type IsUnknown<T> =
  IsAny<T> extends true ? false : unknown extends T ? ([keyof T] extends [never] ? true : false) : false
export type IsUnsafe<T> = IsAny<T> extends true ? true : IsUnknown<T>

export type Simplify<T> = T extends Primitive ? T : T extends object ? { [K in keyof T]: T[K] } : T

export type NumericLiteral<TValue> =
  Extract<TValue, number> extends infer TNumber
    ? TNumber extends number
      ? number extends TNumber
        ? never
        : TNumber
      : never
    : never

export type IntegerLiteral<TValue> =
  NumericLiteral<TValue> extends infer TNumber
    ? TNumber extends number
      ? `${TNumber}` extends `${bigint}`
        ? TNumber
        : never
      : never
    : never

export type SafeExclude<TValue, TExcluded> = TValue extends string
  ? string extends TValue
    ? TExcluded extends string
      ? string extends TExcluded
        ? never
        : TValue
      : Exclude<TValue, TExcluded>
    : Exclude<TValue, TExcluded>
  : TValue extends number
    ? number extends TValue
      ? TExcluded extends number
        ? number extends TExcluded
          ? never
          : TValue
        : Exclude<TValue, TExcluded>
      : Exclude<TValue, TExcluded>
    : TValue extends bigint
      ? bigint extends TValue
        ? TExcluded extends bigint
          ? bigint extends TExcluded
            ? never
            : TValue
          : Exclude<TValue, TExcluded>
        : Exclude<TValue, TExcluded>
      : TValue extends symbol
        ? symbol extends TValue
          ? TExcluded extends symbol
            ? symbol extends TExcluded
              ? never
              : TValue
            : Exclude<TValue, TExcluded>
          : Exclude<TValue, TExcluded>
        : Exclude<TValue, TExcluded>

export type MatchedNan<TValue> = number extends Extract<TValue, number> ? number : never
export type MatchedFinite<TValue> = Extract<TValue, number>
export type MatchedInteger<TValue> = number extends Extract<TValue, number> ? number : IntegerLiteral<TValue>
export type StaticFalsy = false | 0 | 0n | '' | null | undefined
export type InferFalsy = StaticFalsy | number
export type MatchedFalsy<TValue> =
  | Extract<TValue, StaticFalsy>
  | (string extends Extract<TValue, string> ? string : never)
  | (number extends Extract<TValue, number> ? number : never)
  | (bigint extends Extract<TValue, bigint> ? bigint : never)
export type MatchedTruthy<TValue> = SafeExclude<TValue, StaticFalsy>
export type CoveredNan<_TValue> = never
export type CoveredFinite<TValue> = number extends Extract<TValue, number> ? never : NumericLiteral<TValue>
export type CoveredInteger<TValue> = number extends Extract<TValue, number> ? never : IntegerLiteral<TValue>
export type CoveredFalsy<TValue> = Extract<TValue, StaticFalsy>
export type CoveredTruthy<TValue> = TValue extends unknown
  ? IsUnsafe<TValue> extends true
    ? never
    : TValue extends Primitive
      ? IsBroad<TValue> extends true
        ? never
        : TValue extends StaticFalsy
          ? never
          : TValue
      : Extract<TValue, Primitive> extends never
        ? TValue
        : never
  : never

export type UnionToIntersection<T> = [T] extends [never]
  ? never
  : (T extends unknown ? (value: T) => void : never) extends (value: infer TIntersection) => void
    ? TIntersection
    : never

export type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

export type IsUnion<T, TAll = T> = [T] extends [never]
  ? false
  : T extends unknown
    ? [TAll] extends [T]
      ? false
      : true
    : false

export type IsBroad<T> = string extends T
  ? true
  : number extends T
    ? true
    : boolean extends T
      ? true
      : bigint extends T
        ? true
        : symbol extends T
          ? true
          : false

export type LiteralMatch<TValue, TPattern> = Extract<TValue, TPattern> | (TPattern extends TValue ? TPattern : never)

export type RequiredPatternKeys<TPattern extends object> = {
  [K in keyof TPattern]-?: TPattern[K] extends OptionalPattern<unknown> ? never : K
}[keyof TPattern]

export type OptionalPatternKeys<TPattern extends object> = {
  [K in keyof TPattern]-?: TPattern[K] extends OptionalPattern<unknown> ? K : never
}[keyof TPattern]
