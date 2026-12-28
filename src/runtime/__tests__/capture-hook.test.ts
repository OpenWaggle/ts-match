import { describe, expect, it } from 'vitest'
import { assertMatching, isMatching, match, P } from '../../index.js'
import { getCaptureEngine } from '../capture-hook.js'

describe('lazy capture engine registration', () => {
  it('stays unregistered until P.select or P.collect is called, then activates seamlessly', () => {
    expect(getCaptureEngine()).toBeUndefined()

    const mutablePattern: Record<string, unknown> = { a: P.number }
    const prebuiltCheck = isMatching(mutablePattern)

    expect(prebuiltCheck({ a: 1 })).toBe(true)
    expect(prebuiltCheck({ a: 'x' })).toBe(false)
    const opt: string | undefined = undefined
    expect(
      match({
        arr: [1, 2],
        opt,
        rec: { k: 1 },
        map: new Map([['a', 1]]),
        set: new Set(['x']),
      })
        .with(
          {
            arr: P.array(P.number),
            opt: P.optional(P.string),
            rec: P.record(P.string, P.number),
            map: P.map(P.string, P.number),
            set: P.set(P.string),
          },
          () => 'matched',
        )
        .otherwise(() => 'missed'),
    ).toBe('matched')
    expect(() => assertMatching(P.exclude('bad'), 'good')).not.toThrow()
    expect(getCaptureEngine()).toBeUndefined()

    // Calling P.select registers the capture engine and upgrades prebuilt mutable checks.
    mutablePattern['a'] = P.select('a', P.number)
    expect(getCaptureEngine()).toBeDefined()
    expect(prebuiltCheck({ a: 42 })).toBe(true)
    expect(prebuiltCheck({ a: 'nope' })).toBe(false)

    expect(
      match({ a: 42 })
        .with(mutablePattern, (captured) => captured)
        .otherwise(() => null),
    ).toEqual({ a: 42 })

    const selectPattern: unknown = P.select()
    const invalidArray: unknown = P.array(selectPattern)
    expect(() => isMatching(invalidArray, [])).toThrow(TypeError)
  })
})
