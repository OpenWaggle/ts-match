// Type tests for tuple patterns on tuples with optional elements (issue #69).
import { isMatching, match, P } from '../../index.js'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

declare const pair: [string, number?]
declare const readonlyPair: readonly [string, number?]
declare const allOptional: [string?, number?]
declare const triple: [string, number?, boolean?]
declare const nullableOptional: [string, (number | undefined)?]
declare const leadingOptionalVariadic: [string?, ...number[]]
declare const trailingRequiredVariadic: [...string[], number]

// Fixed-length patterns for every valid length are accepted and narrow handler inputs.
const _pairFallback = match(pair)
  .with([P.string], (value) => {
    type _value = Expect<Equal<typeof value, [string]>>
    return value[0].length
  })
  .with([P.string, P.number], ([label, count]) => {
    type _label = Expect<Equal<typeof label, string>>
    type _count = Expect<Equal<typeof count, number>>
    return label.length + count
  })
  .otherwise(() => 0)
type _pairFallback = Expect<Equal<typeof _pairFallback, number>>

// Covering both lengths exhausts [string, number?] in either branch order with narrowed handlers.
const _pairExhaustiveAsc = match(pair)
  .with([P.string], ([s]) => {
    type _s = Expect<Equal<typeof s, string>>
    return s.length
  })
  .with([P.string, P.number], ([s, n]) => {
    type _n = Expect<Equal<typeof n, number>>
    return s.length + n
  })
  .exhaustive()
type _pairExhaustiveAsc = Expect<Equal<typeof _pairExhaustiveAsc, number>>

const _pairExhaustiveDesc = match(pair)
  .with([P.string, P.number], ([s, n]) => {
    type _n = Expect<Equal<typeof n, number>>
    return s.length + n
  })
  .with([P.string], ([s]) => {
    type _s = Expect<Equal<typeof s, string>>
    return s.length
  })
  .exhaustive()
type _pairExhaustiveDesc = Expect<Equal<typeof _pairExhaustiveDesc, number>>

// Readonly tuples with optional elements preserve readonly-ness on handler narrowing.
const _readonlyPairExhaustive = match(readonlyPair)
  .with(P.tuple([P.string]), (_arg) => {
    type _value = Expect<Equal<typeof _arg, readonly [string]>>
    return 'one' as const
  })
  .with(P.tuple([P.string, P.number]), (_arg) => {
    type _value = Expect<Equal<typeof _arg, readonly [string, number]>>
    return 'two' as const
  })
  .exhaustive()
type _readonlyPairExhaustive = Expect<Equal<typeof _readonlyPairExhaustive, 'one' | 'two'>>

// isMatching narrows optional tuples to their matched tuple shape.
if (isMatching([P.string, P.number], pair)) {
  type _first = Expect<Equal<(typeof pair)[0], string>>
  type _second = Expect<Equal<(typeof pair)[1], number>>
  type _length = Expect<Equal<(typeof pair)['length'], 2>>
  const _sum: number = pair[1] + 1
  void _sum
}

// Anonymous and named P.select(...) work at optional tuple positions.
const _anonSelect = match(pair)
  .with([P.string, P.select()], (n) => {
    type _n = Expect<Equal<typeof n, number>>
    return n + 1
  })
  .otherwise(() => 0)
type _anonSelect = Expect<Equal<typeof _anonSelect, number>>

const _namedSelect = match(pair)
  .with([P.string, P.select('n', P.number)], (captured) => {
    type _captured = Expect<Equal<typeof captured, { n: number }>>
    return captured.n + 1
  })
  .otherwise(() => 0)
type _namedSelect = Expect<Equal<typeof _namedSelect, number>>

const _bothSelect = match(pair)
  .with([P.select('s', P.string), P.select('n', P.number)], (captured) => {
    type _s = Expect<Equal<typeof captured.s, string>>
    type _n = Expect<Equal<typeof captured.n, number>>
    return captured.s.length + captured.n
  })
  .otherwise(() => 0)
type _bothSelect = Expect<Equal<typeof _bothSelect, number>>

// P.select inside P.rest over an optional-empty tail does not falsely promise a capture object.
declare const oneItem: [string]
const _restSelectEmptyTail = match(oneItem)
  .with([P.string, P.rest(P.select('n', P.number))], (value) => {
    type _value = Expect<Equal<typeof value, [string]>>
    return value[0]
  })
  .exhaustive()
type _restSelectEmptyTail = Expect<Equal<typeof _restSelectEmptyTail, string>>

// Soundness: a single length does not exhaust a tuple with optional elements.
// @ts-expect-error not exhaustive: [string, number] is not handled
match(pair)
  .with([P.string], () => 'one')
  .exhaustive()

// @ts-expect-error not exhaustive: [string] is not handled
match(pair)
  .with([P.string, P.number], () => 'two')
  .exhaustive()

// @ts-expect-error not exhaustive: [string] is not handled even with P.optional at index 1
match(pair)
  .with([P.string, P.optional(P.number)], () => 'two')
  .exhaustive()

// Impossible tuple patterns on optional and fixed tuples are still rejected.
// @ts-expect-error index 0 is required, so [] cannot match [string, number?]
match(pair).with([], () => 'empty')

// @ts-expect-error index 1 can only be number when present, never boolean
match(pair).with([P.string, P.boolean], () => 'bad')

// @ts-expect-error literal at index 1 cannot be string when element is number?
match(pair).with(['a', 'b'], () => 'bad literal')

// @ts-expect-error under exactOptionalPropertyTypes, index 1 cannot be explicit undefined
match(pair).with([P.string, P.undefined], () => 'undef')

// @ts-expect-error tuple has at most two elements
match(pair).with([P.string, P.number, P.boolean], () => 'too long')

// @ts-expect-error index 0 is required string, so P.rest(P.number) cannot match
match(pair).with([P.rest(P.number)], () => 'bad rest')

declare const fixedPair: [string, number]
// @ts-expect-error empty literal tuple cannot match fixed [string, number]
match(fixedPair).with([], () => 'empty')
// @ts-expect-error swapped literal tuple cannot match fixed [string, number]
match(fixedPair).with([1, 'a'], () => 'swapped')

// P.rest(...) patterns on optional tuples work and stay sound.
const _pairRestExhaustive = match(pair)
  .with([P.string, P.rest(P.number)], () => 'ok')
  .exhaustive()
type _pairRestExhaustive = Expect<Equal<typeof _pairRestExhaustive, 'ok'>>

const _pairRestPartial = match(pair)
  .with([P.string, P.rest(P.boolean)], (_arg) => {
    type _value = Expect<Equal<typeof _arg, [string]>>
    return 'only-string' as const
  })
  .otherwise(() => 'has-number' as const)
type _pairRestPartial = Expect<Equal<typeof _pairRestPartial, 'only-string' | 'has-number'>>

// @ts-expect-error not exhaustive: [string, number] does not match P.rest(P.boolean)
match(pair)
  .with([P.string, P.rest(P.boolean)], () => 'only-string')
  .exhaustive()

// @ts-expect-error not exhaustive: [string, undefined] does not match P.rest(P.number)
match(nullableOptional)
  .with([P.string, P.rest(P.number)], () => 'ok')
  .exhaustive()

const _nullableOptionalExhaustive = match(nullableOptional)
  .with([P.string, P.rest(P.optional(P.number))], () => 'ok')
  .exhaustive()
type _nullableOptionalExhaustive = Expect<Equal<typeof _nullableOptionalExhaustive, 'ok'>>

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

// P.nonEmptyArray rejects impossible leading-optional tuple patterns and narrows index 0 to required.
// @ts-expect-error allOptional starts with string?, so P.nonEmptyArray(P.boolean) can never match
match(allOptional).with(P.nonEmptyArray(P.boolean), () => 'bad')
// @ts-expect-error allOptional starts with string?, so P.nonEmptyArray(P.number) can never match
match(allOptional).with(P.nonEmptyArray(P.number), () => 'bad')

if (isMatching(P.nonEmptyArray(P.string), allOptional)) {
  const _first: string = allOptional[0]
  void _first
}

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

const _trailingRequiredValid = match(trailingRequiredVariadic)
  .with([P.string, P.rest(P.number)], () => 'ok')
  .otherwise(() => 'other')
type _trailingRequiredValid = Expect<Equal<typeof _trailingRequiredValid, 'ok' | 'other'>>

// Multi-pattern .with(p1, p2, ...) and P.union(p1, p2) exhaust optional tuples sequentially.
const _multiPatternPair = match(pair)
  .with([P.string], [P.string, P.number], () => 'ok')
  .exhaustive()
type _multiPatternPair = Expect<Equal<typeof _multiPatternPair, 'ok'>>

const _unionPatternPair = match(pair)
  .with(P.union([P.string], [P.string, P.number]), () => 'ok')
  .exhaustive()
type _unionPatternPair = Expect<Equal<typeof _unionPatternPair, 'ok'>>

// Discriminated prefix with trailing P.rest(...) narrows remaining variants cleanly.
declare const taggedOptionalPair: ['ping' | 'pong', number?]
const _taggedOptionalExhaustive = match(taggedOptionalPair)
  .with(['ping', P.rest(P.number)], () => 'ping')
  .with(['pong', P.rest(P.number)], () => 'pong')
  .exhaustive()
type _taggedOptionalExhaustive = Expect<Equal<typeof _taggedOptionalExhaustive, 'ping' | 'pong'>>

// P.array(P.string) does not exhaust [string, number?] because index 1 can be number.
// @ts-expect-error not exhaustive: [string, number] does not match P.array(P.string)
match(pair)
  .with(P.array(P.string), () => 'strings')
  .exhaustive()

// All-optional tuples accept [], [string], [string, number] and exhaust across all three.
const _allOptionalExhaustive = match(allOptional)
  .with([], () => 0)
  .with([P.string], () => 1)
  .with([P.string, P.number], () => 2)
  .exhaustive()
type _allOptionalExhaustive = Expect<Equal<typeof _allOptionalExhaustive, 0 | 1 | 2>>

// @ts-expect-error not exhaustive: [] is not handled
match(allOptional)
  .with([P.string], () => 1)
  .with([P.string, P.number], () => 2)
  .exhaustive()

// Multi-optional tuples handle intermediate lengths and P.rest.
const _tripleExhaustive = match(triple)
  .with([P.string], () => 1)
  .with([P.string, P.number], () => 2)
  .with([P.string, P.number, P.boolean], () => 3)
  .exhaustive()
type _tripleExhaustive = Expect<Equal<typeof _tripleExhaustive, 1 | 2 | 3>>

// @ts-expect-error not exhaustive: [string, number] is not handled
match(triple)
  .with([P.string], () => 1)
  .with([P.string, P.number, P.boolean], () => 3)
  .exhaustive()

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

// Compiled handlers and promise builders behave the same way.
export const handlePair = match
  .handler<[string, number?]>()
  .with([P.string], ([s]) => s.length)
  .with([P.string, P.number], ([s, n]) => s.length + n)
  .exhaustive()
type _handlePair = Expect<Equal<typeof handlePair, (value: [string, number?]) => number>>

// @ts-expect-error not exhaustive: [string, number] is not handled
match
  .handler<[string, number?]>()
  .with([P.string], () => 'one')
  .exhaustive()

const _promisePair = match
  .promise(Promise.resolve(pair))
  .with([P.string], ([s]) => s.length)
  .with([P.string, P.number], ([s, n]) => s.length + n)
  .exhaustive()
type _promisePair = Expect<Equal<typeof _promisePair, Promise<number>>>

// @ts-expect-error not exhaustive: [string, number] is not handled
void match
  .promise(Promise.resolve(pair))
  .with([P.string], () => 'one')
  .exhaustive()
