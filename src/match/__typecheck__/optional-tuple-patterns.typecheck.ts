// Type tests for tuple patterns on tuples with optional elements (issue #69).
import { match, P } from '../../index.js'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

declare const pair: [string, number?]
declare const readonlyPair: readonly [string, number?]
declare const allOptional: [string?, number?]
declare const triple: [string, number?, boolean?]
declare const nullableOptional: [string, (number | undefined)?]

// Fixed-length patterns for every valid length are accepted.
const _pairFallback = match(pair)
  .with([P.string], () => 'one')
  .with([P.string, P.number], () => 'two')
  .otherwise(() => 'other')
type _pairFallback = Expect<Equal<typeof _pairFallback, 'one' | 'two' | 'other'>>

// Covering both lengths exhausts [string, number?] in either branch order.
const _pairExhaustiveAsc = match(pair)
  .with([P.string], () => 'one')
  .with([P.string, P.number], () => 'two')
  .exhaustive()
type _pairExhaustiveAsc = Expect<Equal<typeof _pairExhaustiveAsc, 'one' | 'two'>>

const _pairExhaustiveDesc = match(pair)
  .with([P.string, P.number], () => 'two')
  .with([P.string], () => 'one')
  .exhaustive()
type _pairExhaustiveDesc = Expect<Equal<typeof _pairExhaustiveDesc, 'one' | 'two'>>

// Readonly tuples with optional elements behave the same way.
const _readonlyPairExhaustive = match(readonlyPair)
  .with(P.tuple([P.string]), () => 'one')
  .with(P.tuple([P.string, P.number]), () => 'two')
  .exhaustive()
type _readonlyPairExhaustive = Expect<Equal<typeof _readonlyPairExhaustive, 'one' | 'two'>>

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
  .with([P.string, P.rest(P.boolean)], () => 'only-string')
  .otherwise(() => 'has-number')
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
  .with([P.string], () => 'one')
  .with([P.string, P.number], () => 'two')
  .exhaustive()
type _handlePair = Expect<Equal<typeof handlePair, (value: [string, number?]) => 'one' | 'two'>>

// @ts-expect-error not exhaustive: [string, number] is not handled
match
  .handler<[string, number?]>()
  .with([P.string], () => 'one')
  .exhaustive()

const _promisePair = match
  .promise(Promise.resolve(pair))
  .with([P.string], () => 'one')
  .with([P.string, P.number], () => 'two')
  .exhaustive()
type _promisePair = Expect<Equal<typeof _promisePair, Promise<'one' | 'two'>>>

// @ts-expect-error not exhaustive: [string, number] is not handled
void match
  .promise(Promise.resolve(pair))
  .with([P.string], () => 'one')
  .exhaustive()
