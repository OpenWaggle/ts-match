import { describe, expect, it } from 'vitest'
import { assertMatching, isMatching, match, P } from '../../index.js'

describe('pattern helpers', () => {
  it('matches wildcard, literals, primitive helpers, null, undefined, booleans, symbols, and bigint', () => {
    const symbol = Symbol('s')

    expect(
      match('anything')
        .with(P._, () => true)
        .exhaustive(),
    ).toBe(true)
    expect(
      match(1n)
        .with(1n, () => 'bigint')
        .otherwise(() => 'no'),
    ).toBe('bigint')
    expect(
      match(symbol)
        .with(symbol, () => 'symbol')
        .otherwise(() => 'no'),
    ).toBe('symbol')
    expect(
      match(null)
        .with(P.null, () => 'null')
        .otherwise(() => 'no'),
    ).toBe('null')
    expect(
      match(undefined)
        .with(P.undefined, () => 'undefined')
        .otherwise(() => 'no'),
    ).toBe('undefined')
    expect(
      match(false)
        .with(P.boolean, () => 'boolean')
        .otherwise(() => 'no'),
    ).toBe('boolean')
  })

  it('matches union and exclude patterns', () => {
    expect(
      match('warning')
        .with(P.union('error', 'warning'), () => 'alert')
        .otherwise(() => 'noop'),
    ).toBe('alert')
    function getLevel(): 'info' | 'error' {
      return 'info'
    }
    expect(
      match(getLevel())
        .with(P.exclude('error'), () => 'not-error')
        .otherwise(() => 'error'),
    ).toBe('not-error')
  })

  it('matches optional object properties', () => {
    const pattern = { name: P.optional(P.string) }

    const empty: unknown = {}
    const undefinedName: unknown = { name: undefined }
    const stringName: unknown = { name: 'Diego' }
    const numberName: unknown = { name: 1 }

    expect(
      match(empty)
        .with(pattern, () => true)
        .otherwise(() => false),
    ).toBe(true)
    expect(
      match(undefinedName)
        .with(pattern, () => true)
        .otherwise(() => false),
    ).toBe(true)
    expect(
      match(stringName)
        .with(pattern, () => true)
        .otherwise(() => false),
    ).toBe(true)
    expect(
      match(numberName)
        .with(pattern, () => true)
        .otherwise(() => false),
    ).toBe(false)
  })

  it('matches nested objects, symbol keys, and class instances structurally', () => {
    const KIND = Symbol('kind')
    class User {
      readonly role = 'admin'
      constructor(readonly name: string) {}
    }

    expect(
      match({ user: new User('Diego'), [KIND]: 'user' })
        .with({ user: { role: 'admin', name: P.string }, [KIND]: 'user' }, () => true)
        .otherwise(() => false),
    ).toBe(true)
  })

  it('supports instanceOf and predicate patterns', () => {
    const error: unknown = new TypeError('boom')

    expect(
      match(error)
        .with(P.instanceOf(TypeError), (value) => value.message)
        .otherwise(() => 'no'),
    ).toBe('boom')
    expect(
      match(10)
        .with(
          P.when((value): value is number => typeof value === 'number' && value > 5),
          () => true,
        )
        .otherwise(() => false),
    ).toBe(true)
    const broadThree: number = 3
    expect(
      match(broadThree)
        .when(
          (value): value is number => typeof value === 'number' && value > 5,
          () => true,
        )
        .otherwise(() => false),
    ).toBe(false)
  })

  it('supports arrays, non-empty arrays, tuples, rest, and nested tuples', () => {
    const emptyArray: unknown = []
    expect(
      match(emptyArray)
        .with(P.array(P.string), () => true)
        .otherwise(() => false),
    ).toBe(true)
    expect(
      match(emptyArray)
        .with(P.nonEmptyArray(P.string), () => true)
        .otherwise(() => false),
    ).toBe(false)
    expect(
      match(['a', [1, 2]])
        .with([P.string, P.tuple([P.number, P.number])], () => true)
        .otherwise(() => false),
    ).toBe(true)
    expect(
      match(['cmd', 1, 2, 3])
        .with([P.string, P.rest(P.number)], () => true)
        .otherwise(() => false),
    ).toBe(true)
  })

  it('throws on invalid rest placement and selection usage', () => {
    // @ts-expect-error runtime validation still rejects non-final P.rest placement for JavaScript callers
    expect(() => isMatching([P.rest(P.string), P.string], ['x'])).toThrow(TypeError)
    // @ts-expect-error runtime validation still rejects top-level P.rest usage for JavaScript callers
    expect(() => isMatching(P.rest(P.string), 'x')).toThrow(TypeError)
    // @ts-expect-error runtime validation still rejects duplicate anonymous selections for JavaScript callers
    expect(() => isMatching({ a: P.select(), b: P.select() }, { a: 1, b: 2 })).toThrow(TypeError)
    // @ts-expect-error runtime validation still rejects selections inside P.exclude for JavaScript callers
    expect(() => isMatching(P.exclude(P.select()), { a: 1 })).toThrow(TypeError)
  })

  it('supports records and canonical numeric keys', () => {
    expect(
      match({ 1: 'one', 2: 'two' })
        .with(P.record(P.number, P.string), () => true)
        .otherwise(() => false),
    ).toBe(true)
    expect(
      match({ '01': 'one' })
        .with(P.record(P.number, P.string), () => true)
        .otherwise(() => false),
    ).toBe(false)
    const emptyObject: unknown = {}
    const numericArray: unknown = [1, 2]
    expect(
      match(emptyObject)
        .with(P.nonEmptyRecord(P.string, P.number), () => true)
        .otherwise(() => false),
    ).toBe(false)
    expect(
      match(numericArray)
        .with(P.record(P.string, P.number), () => true)
        .otherwise(() => false),
    ).toBe(false)
  })

  it('dispatches built-in patterns through PATTERN_MATCHER and ignores token-only or inherited fakes', () => {
    const patternToken = Symbol.for('@openwaggle/ts-match.pattern')
    const matcherToken = Symbol.for('@openwaggle/ts-match.matcher')
    expect(typeof Reflect.get(P.string, matcherToken)).toBe('function')

    const forgedTokenOnly = Object.freeze({ [patternToken]: 'primitive', primitive: 'string' })
    expect(isMatching(forgedTokenOnly, 'hello')).toBe(false)
    expect(isMatching(forgedTokenOnly, { primitive: 'string' })).toBe(false)
    expect(() => assertMatching(forgedTokenOnly, 'hello')).toThrow(/pattern is missing a runtime matcher/u)

    const forgedOptional = Object.freeze({ [patternToken]: 'optional', pattern: P.number })
    expect(isMatching({ a: forgedOptional }, {})).toBe(false)
    expect(isMatching({ a: forgedOptional }, { a: 1 })).toBe(false)

    const forgedRest = Object.freeze({ [patternToken]: 'rest', pattern: P.number })
    expect(isMatching([forgedRest], [1, 2])).toBe(false)
    expect(isMatching([forgedRest], [])).toBe(false)

    const forgedCollect = Object.freeze({ [patternToken]: 'collect', name: 'x', pattern: P.string })
    expect(isMatching(forgedCollect, 'hello')).toBe(false)

    const inheritedTokenOnly = Object.assign(Object.create({ [patternToken]: 'primitive', primitive: 'string' }), {
      role: 'admin',
    })
    expect(isMatching(inheritedTokenOnly, 'hello')).toBe(false)
    expect(isMatching(inheritedTokenOnly, { role: 'admin' })).toBe(true)
  })

  it('returns a shared frozen instance for anonymous P.select()', () => {
    const first = P.select()
    const second = P.select()
    expect(first).toBe(second)
    expect(Object.isFrozen(first)).toBe(true)
    expect(Reflect.apply(P.select, undefined, [undefined])).toBe(first)
    expect(P.select('id')).not.toBe(first)
    expect(P.select('id', P.string)).not.toBe(first)

    const anonymousString: unknown = Reflect.apply(P.select, undefined, [undefined, P.string])
    expect(anonymousString).not.toBe(first)
    expect(Object.isFrozen(anonymousString)).toBe(true)
    expect(isMatching(anonymousString, 'ok')).toBe(true)
    expect(isMatching(anonymousString, 123)).toBe(false)
  })
})
