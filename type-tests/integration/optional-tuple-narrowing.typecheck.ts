// Runs under both strict (`exactOptionalPropertyTypes: true`) and loose (`false`) tsconfigs.
import { isMatching, match, P } from '../../src/index.js'
import type { PrimitivePattern, RemainingAfterPattern } from '../../src/types/index.js'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T
type IsLooseOptional = [undefined] extends readonly [never?] ? true : false

declare const pair: [string, number?]
declare const nullableOptional: [string, (number | undefined)?]

// Optional-tuple narrowing works cleanly under both strict and loose exactOptionalPropertyTypes.
const _pairHandled = match(pair)
  .with([P.string], ([s]) => s.length)
  .with([P.string, P.optional(P.number)], ([s, n]) => {
    type _n = Expect<Equal<typeof n, IsLooseOptional extends true ? number | undefined : number>>
    return s.length + (n ?? 0)
  })
  .exhaustive()
type _pairHandled = Expect<Equal<typeof _pairHandled, number>>

const _pairNumberNarrowed = match(pair)
  .with([P.string, P.number], ([s, n]) => {
    type _n = Expect<Equal<typeof n, number>>
    return s.length + n
  })
  .otherwise(() => 0)
type _pairNumberNarrowed = Expect<Equal<typeof _pairNumberNarrowed, number>>

// Explicit P.optional covers both omitted/present (with [P.string]) and explicit undefined in loose mode.
const _pairWithOptionalRest = match(pair)
  .with([P.string, P.rest(P.optional(P.number))], () => 'ok')
  .exhaustive()
type _pairWithOptionalRest = Expect<Equal<typeof _pairWithOptionalRest, 'ok'>>

// Remaining after [P.string] + [P.string, P.number] is `never` in strict mode and `[string, undefined]` in loose mode.
type RemainingAfterLengths = RemainingAfterPattern<
  RemainingAfterPattern<[string, number?], readonly [PrimitivePattern<string>]>,
  readonly [PrimitivePattern<string>, PrimitivePattern<number>]
>
type _checkRemainingAfterLengths = Expect<
  Equal<RemainingAfterLengths, IsLooseOptional extends true ? [string, undefined] : never>
>

// Remaining after [P.string, P.rest(P.number)] is `never` in strict mode and keeps `[string, number?]` in loose mode.
type RemainingAfterNumberRest = RemainingAfterPattern<
  [string, number?],
  readonly [PrimitivePattern<string>, ReturnType<typeof P.rest<PrimitivePattern<number>>>]
>
type _checkRemainingAfterRest = Expect<
  Equal<RemainingAfterNumberRest, IsLooseOptional extends true ? [string, number?] : never>
>

// Anonymous P.select() on an optional element preserves `undefined` in loose mode.
const _selected = match(pair)
  .with([P.string, P.select()], (value) => {
    type _value = Expect<Equal<typeof value, IsLooseOptional extends true ? number | undefined : number>>
    return value
  })
  .otherwise(() => 0)
void _selected

// Explicit `(number | undefined)?` never exhausts with P.rest(P.number) in either mode.
// @ts-expect-error not exhaustive: [string, undefined] does not match P.rest(P.number)
match(nullableOptional)
  .with([P.string, P.rest(P.number)], () => 'ok')
  .exhaustive()

if (isMatching([P.string, P.number], pair)) {
  const _n: number = pair[1]
  void _n
}

// Leading-optional variadic tuples preserve loose-mode undefined after [] and in P.nonEmptyArray.
type RemainingAfterEmptyLeadingOptional = RemainingAfterPattern<[string?, ...number[]], readonly []>
type _checkRemainingAfterEmptyLeadingOptional = Expect<
  Equal<
    RemainingAfterEmptyLeadingOptional,
    IsLooseOptional extends true ? [string | undefined, ...number[]] : [string, ...number[]]
  >
>

declare const leadingOptional: [string?, ...number[]]
const _nonEmptyLeadingOptional = match(leadingOptional)
  .with(P.nonEmptyArray(P.string), (value) => {
    type _value = Expect<Equal<typeof value, [string]>>
    return value[0]
  })
  .otherwise(() => '')
type _nonEmptyLeadingOptional = Expect<Equal<typeof _nonEmptyLeadingOptional, string>>
