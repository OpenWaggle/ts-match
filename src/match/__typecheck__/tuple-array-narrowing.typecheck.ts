// Type tests for narrowing variable-length arrays with tuple patterns (issue #76).
import { assertMatching, isMatching, match, P } from '../../index.js'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

declare const readonlyNums: readonly number[]
declare const mutableNums: number[]
declare const readonlyMixed: readonly (string | number)[]
declare const mutableMixed: (string | number)[]

// Readonly variable-length array narrows to a readonly fixed-length tuple.
const _readonlyPair = match(readonlyNums)
  .with([P.number, P.number], (value) => {
    type _v = Expect<Equal<typeof value, readonly [number, number]>>
    const [a, b] = value
    type _a = Expect<Equal<typeof a, number>>
    type _b = Expect<Equal<typeof b, number>>
    return a + b + value[0] + value[1]
  })
  .with([], (value) => {
    type _v = Expect<Equal<typeof value, readonly []>>
    return value.length
  })
  .otherwise(() => null)
type _readonlyPair = Expect<Equal<typeof _readonlyPair, number | null>>

// Mutable variable-length array narrows to a mutable fixed-length tuple.
const _mutablePair = match(mutableNums)
  .with([P.number, P.number], (value) => {
    type _v = Expect<Equal<typeof value, [number, number]>>
    value[0] = value[1]
    return value[0] + value[1]
  })
  .with([], (value) => {
    type _v = Expect<Equal<typeof value, []>>
    return value.length
  })
  .otherwise(() => 0)
type _mutablePair = Expect<Equal<typeof _mutablePair, number>>

// Each tuple position narrows by its pattern, including literals and P.tuple(...).
const _mixedReadonly = match(readonlyMixed)
  .with(['ok', P.number], (value) => {
    type _v = Expect<Equal<typeof value, readonly ['ok', number]>>
    return value[1]
  })
  .with(P.tuple([P.string, P.number]), (value) => {
    type _v = Expect<Equal<typeof value, readonly [string, number]>>
    return value[0].length + value[1]
  })
  .otherwise(() => 0)
type _mixedReadonly = Expect<Equal<typeof _mixedReadonly, number>>

const _mixedMutable = match(mutableMixed)
  .with([P.string, P.number], (value) => {
    type _v = Expect<Equal<typeof value, [string, number]>>
    return value[0].toUpperCase()
  })
  .otherwise(() => '')
type _mixedMutable = Expect<Equal<typeof _mixedMutable, string>>

// P.rest(...) narrows both the fixed prefix and the rest element type while keeping readonly-ness.
const _restReadonly = match(readonlyMixed)
  .with([P.string, P.rest(P.number)], (value) => {
    type _v = Expect<Equal<typeof value, readonly [string, ...number[]]>>
    return value[0].length + value.length
  })
  .with([P.rest(P.number)], (value) => {
    type _v = Expect<Equal<typeof value, readonly number[]>>
    return value.length
  })
  .otherwise(() => 0)
type _restReadonly = Expect<Equal<typeof _restReadonly, number>>

const _restMutable = match(mutableMixed)
  .with([P.string, P.rest(P.number)], (value) => {
    type _v = Expect<Equal<typeof value, [string, ...number[]]>>
    return value[0].length
  })
  .otherwise(() => 0)
type _restMutable = Expect<Equal<typeof _restMutable, number>>

// Exhaustive split on readonly array: [] followed by [P.number, P.rest(P.number)].
const _exhaustiveArray = match(readonlyNums)
  .with([], (value) => {
    type _v = Expect<Equal<typeof value, readonly []>>
    return value.length
  })
  .with([P.number, P.rest(P.number)], (value) => {
    type _v = Expect<Equal<typeof value, readonly [number, ...number[]]>>
    return value[0]
  })
  .exhaustive()
type _exhaustiveArray = Expect<Equal<typeof _exhaustiveArray, number>>

// Works in match.handler and match.promise.
const pairHandler = match
  .handler<readonly number[]>()
  .with([P.number, P.number], (value) => {
    type _v = Expect<Equal<typeof value, readonly [number, number]>>
    return value[0] + value[1]
  })
  .otherwise(() => 0)
type _handler = Expect<Equal<ReturnType<typeof pairHandler>, number>>
void pairHandler

const _promise = match
  .promise(Promise.resolve(readonlyNums))
  .with([P.number, P.number], (value) => {
    type _v = Expect<Equal<typeof value, readonly [number, number]>>
    return value[0] + value[1]
  })
  .otherwise(() => 0)
type _promise = Expect<Equal<typeof _promise, Promise<number>>>

// Works with isMatching and assertMatching.
if (isMatching([P.number, P.number], readonlyNums)) {
  const pair: readonly [number, number] = readonlyNums
  const [a, b] = readonlyNums
  type _a = Expect<Equal<typeof a, number>>
  type _b = Expect<Equal<typeof b, number>>
  const sum: number = pair[0] + pair[1] + a + b
  void sum
}

export function assertMutablePair(value: number[]): [number, number] {
  assertMatching([P.number, P.number], value)
  type _first = Expect<Equal<(typeof value)[0], number>>
  type _second = Expect<Equal<(typeof value)[1], number>>
  return value
}

// Works with P.select(...) inside tuple patterns on arrays.
const _selected = match(readonlyMixed)
  .with([P.select('label', P.string), P.select('count', P.number)], (captured) => {
    type _captured = Expect<Equal<typeof captured, { label: string; count: number }>>
    return `${captured.label}:${String(captured.count)}`
  })
  .with([P.string, P.select()], (second) => {
    type _second = Expect<Equal<typeof second, string | number>>
    return String(second)
  })
  .otherwise(() => '')
type _selected = Expect<Equal<typeof _selected, string>>

// Union containing a variable-length array narrows only matching members.
declare const arrayOrString: readonly number[] | string
const _unionMatch = match(arrayOrString)
  .with([P.number, P.number], (value) => {
    type _v = Expect<Equal<typeof value, readonly [number, number]>>
    return value[0] + value[1]
  })
  .otherwise(() => 0)
type _unionMatch = Expect<Equal<typeof _unionMatch, number>>

// Leading-required variadic tuple narrows to a fixed tuple; trailing-required stays preserved.
declare const leadingVar: readonly [string, ...number[]]
const _leadingVar = match(leadingVar)
  .with([P.string, P.number], (value) => {
    type _v = Expect<Equal<typeof value, readonly [string, number]>>
    return value[1]
  })
  .otherwise(() => 0)
type _leadingVar = Expect<Equal<typeof _leadingVar, number>>

declare const trailingVar: [...string[], number]
const _trailingVar = match(trailingVar)
  .with([P.rest(P.any)], (value) => {
    type _v = Expect<Equal<typeof value, [...string[], number]>>
    return value.length
  })
  .otherwise(() => 0)
type _trailingVar = Expect<Equal<typeof _trailingVar, number>>
