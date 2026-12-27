// Type tests for variadic and recursive tuple patterns (issue #69).
import { match, P } from '../../index.js'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

declare const leadingOptionalVariadic: [string?, ...number[]]
declare const trailingRequiredVariadic: [...string[], number]

// Variadic tuples with leading optional or trailing required elements.
const _leadingOptionalRest = match(leadingOptionalVariadic)
  .with([P.rest(P.union(P.string, P.number))], () => 'ok')
  .exhaustive()
type _leadingOptionalRest = Expect<Equal<typeof _leadingOptionalRest, 'ok'>>

const _leadingOptionalNarrowed = match(leadingOptionalVariadic)
  .with([P.string], (v) => {
    type _v = Expect<Equal<typeof v, [string]>>
    return v[0].length
  })
  .with([P.rest(P.boolean)], (v) => {
    type _v = Expect<Equal<typeof v, []>>
    return v.length
  })
  .otherwise(() => 0)
type _leadingOptionalNarrowed = Expect<Equal<typeof _leadingOptionalNarrowed, number>>

// Matching [] on [string?, ...number[]] leaves [string, ...number[]] so [P.string, P.rest(P.number)] exhausts it.
const _leadingOptionalSplitEmpty = match(leadingOptionalVariadic)
  .with([], () => 'empty')
  .with([P.string, P.rest(P.number)], ([head]) => head)
  .exhaustive()
type _leadingOptionalSplitEmpty = Expect<Equal<typeof _leadingOptionalSplitEmpty, string>>

// @ts-expect-error index 0 can only be string when present, never number
match(leadingOptionalVariadic).with([P.number, P.string], () => 'bad')

// @ts-expect-error index 1 in [string?, ...number[]] can never be a string literal
match(leadingOptionalVariadic).with(['hello', 'NOT_A_NUMBER'], () => 'bad')

// @ts-expect-error under exactOptionalPropertyTypes, index 0 cannot be explicit undefined
match(leadingOptionalVariadic).with([P.undefined], () => 'bad')

// @ts-expect-error trailing required number cannot match P.rest(P.boolean)
match(trailingRequiredVariadic).with([P.rest(P.boolean)], () => 'bad')

// @ts-expect-error trailing required number cannot match [P.string]
match(trailingRequiredVariadic).with([P.string], () => 'bad')

// @ts-expect-error trailing required number cannot match ['ONLY_STRING']
match(trailingRequiredVariadic).with(['ONLY_STRING'], () => 'bad')

// @ts-expect-error trailing required number cannot match [P.number, P.string]
match(trailingRequiredVariadic).with([P.number, P.string], () => 'bad')

// @ts-expect-error trailing required number cannot match [P.string, P.rest(P.string)]
match(trailingRequiredVariadic).with([P.string, P.rest(P.string)], () => 'bad')

// @ts-expect-error trailing required number cannot match P.nonEmptyArray(P.string)
match(trailingRequiredVariadic).with(P.nonEmptyArray(P.string), () => 'bad')

// Matching [] on a union containing [...string[], number] preserves the trailing-required tuple shape.
declare const emptyOrTrailing: [] | [...string[], number]
match(emptyOrTrailing)
  .with([], () => 'empty')
  // @ts-expect-error remaining is [...string[], number], which cannot match [P.string]
  .with([P.string], () => 'bad')
  .otherwise(() => 'other')

const _trailingRequiredValid = match(trailingRequiredVariadic)
  .with([P.string, P.rest(P.number)], () => 'ok')
  .otherwise(() => 'other')
type _trailingRequiredValid = Expect<Equal<typeof _trailingRequiredValid, 'ok' | 'other'>>

// Recursive array and tuple types do not trigger TS2589 in .with(...) suggestion overloads.
type Json = string | number | boolean | null | readonly Json[] | { readonly [k: string]: Json }
type SExpr = string | readonly [string, ...SExpr[]]
type TreeTuple = [string, TreeTuple?]

declare const json: Json
const _jsonLabel = match(json)
  .with(P.string, (value) => value)
  .with(P.array(P._), (items) => String(items.length))
  .otherwise(() => 'other')
type _jsonLabel = Expect<Equal<typeof _jsonLabel, string>>

declare const sexpr: SExpr
const _sexprLabel = match(sexpr)
  .with(P.string, (atom) => atom)
  .with([P.string, P.rest(P._)], ([head]) => head)
  .exhaustive()
type _sexprLabel = Expect<Equal<typeof _sexprLabel, string>>

declare const treeTuple: TreeTuple
const _treeLabel = match(treeTuple)
  .with([P.string], ([name]) => name)
  .with([P.string, P._], ([name]) => name)
  .exhaustive()
type _treeLabel = Expect<Equal<typeof _treeLabel, string>>
