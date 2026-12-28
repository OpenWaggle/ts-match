import { describe, expect, it, vi } from 'vitest'

describe('lazy capture engine registration', () => {
  it('stays unregistered until P.select is called, then upgrades prebuilt guards seamlessly', async () => {
    vi.resetModules()
    const [{ assertMatching, isMatching, match, P }, { getCaptureEngine }] = await Promise.all([
      import('../../index.js'),
      import('../capture-hook.js'),
    ])

    expect(getCaptureEngine()).toBeUndefined()

    const mutablePattern: Record<string, unknown> = { a: P.number }
    const prebuiltCheck = isMatching(mutablePattern)
    const hoistedBuiltInCheck = isMatching(P.array(P.number))

    expect(prebuiltCheck({ a: 1 })).toBe(true)
    expect(prebuiltCheck({ a: 'x' })).toBe(false)
    expect(hoistedBuiltInCheck([1, 2])).toBe(true)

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

    // Calling P.select registers the capture engine and upgrades prebuilt mutable and hoisted guards.
    mutablePattern['a'] = P.select('a', P.number)
    expect(getCaptureEngine()).toBeDefined()
    expect(prebuiltCheck({ a: 42 })).toBe(true)
    expect(prebuiltCheck({ a: 'nope' })).toBe(false)
    expect(hoistedBuiltInCheck([1, 2])).toBe(true)
    expect(hoistedBuiltInCheck(['bad'])).toBe(false)

    expect(
      match({ a: 42 })
        .with(mutablePattern, (captured) => captured)
        .otherwise(() => null),
    ).toEqual({ a: 42 })

    const selectPattern: unknown = P.select()
    const invalidArray: unknown = P.array(selectPattern)
    expect(() => isMatching(invalidArray, [])).toThrow(TypeError)
  })

  it('replays a match when a lazy getter invokes the first P.select call mid-match', async () => {
    vi.resetModules()
    const [{ isMatching, match, P }, { getCaptureEngine }] = await Promise.all([
      import('../../index.js'),
      import('../capture-hook.js'),
    ])

    expect(getCaptureEngine()).toBeUndefined()

    const lazyPattern = {
      type: 'text' as const,
      get body() {
        return P.select()
      },
    }

    const result = match({ type: 'text' as const, body: 'hello' })
      .with(lazyPattern, (body) => body)
      .otherwise(() => 'missed')

    expect(getCaptureEngine()).toBeDefined()
    expect(result).toBe('hello')

    // Also verify mid-match registration replays container validation in isMatching.
    vi.resetModules()
    const [freshApi, freshHook] = await Promise.all([import('../../index.js'), import('../capture-hook.js')])
    expect(freshHook.getCaptureEngine()).toBeUndefined()
    const lazyInvalidContainer = {
      get items() {
        const select: unknown = freshApi.P.select()
        return freshApi.P.array(select)
      },
    }
    expect(() => freshApi.isMatching(lazyInvalidContainer, { items: [1] })).toThrow(TypeError)
    expect(isMatching({ a: 1 }, { a: 1 })).toBe(true)
  })

  it('registers via P.collect only after argument validation succeeds', async () => {
    vi.resetModules()
    const [{ match, P }, { getCaptureEngine }] = await Promise.all([
      import('../../index.js'),
      import('../capture-hook.js'),
    ])

    expect(getCaptureEngine()).toBeUndefined()

    expect(() => Reflect.apply(P.collect, undefined, ['ids'])).toThrow(TypeError)
    expect(() => Reflect.apply(P.collect, undefined, [null, P.string])).toThrow(TypeError)
    expect(getCaptureEngine()).toBeUndefined()

    const pattern = P.array(P.collect('ids', P.string))
    expect(getCaptureEngine()).toBeDefined()
    expect(
      match(['a', 'b'])
        .with(pattern, ({ ids }) => ids)
        .otherwise(() => []),
    ).toEqual(['a', 'b'])
  })
})
