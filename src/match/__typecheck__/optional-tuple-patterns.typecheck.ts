// Type tests for tuple patterns on tuples with optional elements (issue #69).
import { isMatching, match, P } from '../../index.js'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

declare const pair: [string, number?]
declare const readonlyPair: readonly [string, number?]
declare const allOptional: [string?, number?]
declare const triple: [string, number?, boolean?]
declare const nullableOptional: [string, (number | undefined)?]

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

// P.select inside P.rest reflects both zero-item and non-empty rest runtime payloads.
const _restNamedSelect = match(pair)
  .with([P.string, P.rest(P.select('n', P.number))], (payload) => {
    type _payload = Expect<Equal<typeof payload, [string] | { n: number }>>
    return Array.isArray(payload) ? payload[0] : String(payload.n)
  })
  .exhaustive()
type _restNamedSelect = Expect<Equal<typeof _restNamedSelect, string>>

const _restCombinedSelect = match(pair)
  .with([P.select('s', P.string), P.rest(P.select('n', P.number))], (payload) => {
    type _payload = Expect<Equal<typeof payload, { s: string } | { s: string; n: number }>>
    return 'n' in payload ? `${payload.s}:${String(payload.n)}` : payload.s
  })
  .exhaustive()
type _restCombinedSelect = Expect<Equal<typeof _restCombinedSelect, string>>

const _restAnonSelect = match(pair)
  .with([P.string, P.rest(P.select())], (payload) => {
    type _payload = Expect<Equal<typeof payload, [string] | number>>
    return Array.isArray(payload) ? payload[0] : String(payload)
  })
  .exhaustive()
type _restAnonSelect = Expect<Equal<typeof _restAnonSelect, string>>

declare const oneOrTwo: [string] | [string, number]
const _restUnionSelect = match(oneOrTwo)
  .with([P.string, P.rest(P.select('n', P.number))], (payload) => {
    type _payload = Expect<Equal<typeof payload, [string] | { n: number }>>
    return Array.isArray(payload) ? payload[0] : String(payload.n)
  })
  .exhaustive()
type _restUnionSelect = Expect<Equal<typeof _restUnionSelect, string>>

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

// P.nonEmptyArray rejects impossible leading-optional tuple patterns and narrows index 0 to required.
// @ts-expect-error allOptional starts with string?, so P.nonEmptyArray(P.boolean) can never match
match(allOptional).with(P.nonEmptyArray(P.boolean), () => 'bad')
// @ts-expect-error allOptional starts with string?, so P.nonEmptyArray(P.number) can never match
match(allOptional).with(P.nonEmptyArray(P.number), () => 'bad')

if (isMatching(P.nonEmptyArray(P.string), allOptional)) {
  const _first: string = allOptional[0]
  void _first
}

const _pairNonEmptyStrings = match(pair)
  .with(P.nonEmptyArray(P.string), (value) => {
    type _value = Expect<Equal<typeof value, [string]>>
    return value[0]
  })
  .otherwise(() => 'has-number')
type _pairNonEmptyStrings = Expect<Equal<typeof _pairNonEmptyStrings, string>>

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
