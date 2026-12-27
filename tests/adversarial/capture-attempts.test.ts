import { describe, expect, it } from 'vitest'
import { isMatching, match, P } from '../../src/index.js'

/** Generous bound for the predicate-heavy attempt below: about 7 ms bounded, 560 ms unbounded. */
const MAX_PREDICATE_ATTEMPT_MS = 200

// Capture summaries of mutable patterns live for one match attempt only (src/runtime/pattern-cache.ts).
describe('capture summaries per match attempt', () => {
  it('sees a mutable pattern change between matches', () => {
    const pattern: Record<string, unknown> = { names: P.array(P.string) }
    const users: unknown = { names: ['ada', 'grace'] }

    expect(
      match(users)
        .with(pattern, (payload) => payload)
        .otherwise(() => null),
    ).toBe(users)

    pattern['names'] = P.array(P.collect('collected', P.string))
    expect(
      match(users)
        .with(pattern, (payload) => payload)
        .otherwise(() => null),
    ).toEqual({
      collected: ['ada', 'grace'],
    })

    pattern['names'] = P.array(P.string)
    expect(
      match(users)
        .with(pattern, (payload) => payload)
        .otherwise(() => null),
    ).toBe(users)
  })

  it('keeps an outer attempt intact when a predicate runs a nested match', () => {
    const inner = (value: unknown) =>
      match(value)
        .with(P.array(P.collect('tags', P.string)), ({ tags }) => tags.length > 0)
        .otherwise(() => false)

    const result = match({ id: 7, tags: ['a', 'b'], extra: [1] })
      .with(
        {
          id: P.select('id'),
          tags: P.when(inner),
          extra: P.array(P.collect('extra', P.number)),
        },
        (payload) => payload,
      )
      .otherwise(() => null)

    expect(result).toEqual({ id: 7, extra: [1] })
  })

  it('recovers after an attempt throws', () => {
    const pattern: Record<string, unknown> = {
      list: P.array({ name: P.collect('names', P.string) }),
      check: P.when(() => {
        throw new Error('predicate failed')
      }),
    }
    const value = { list: [{ name: 'ada' }], check: true }

    expect(() =>
      match(value)
        .with(pattern, () => 'matched')
        .otherwise(() => 'fallback'),
    ).toThrow('predicate failed')
    const misplacedCollect: Record<string, unknown> = { name: P.collect('names', P.string) }
    expect(() => isMatching(misplacedCollect, { name: 'ada' })).toThrow(
      'P.collect(name, pattern) can only be used inside repeated containers.',
    )

    pattern['check'] = true
    expect(
      match(value)
        .with(pattern, (payload) => payload)
        .otherwise(() => null),
    ).toEqual({ names: ['ada'] })
  })

  it('handles deep mutable patterns, one summary per subpattern', () => {
    const depth = 24
    let item: unknown = { leaf: P.collect('leaves', P.number) }
    let value: unknown = { leaf: 1 }
    for (let level = 0; level < depth; level += 1) {
      item = { next: item }
      value = { next: value }
    }

    const pattern: Record<string, unknown> = { list: P.array(item) }
    const matching: unknown = { list: [value, value] }
    const mismatching: unknown = { list: [value, { next: null }] }

    expect(
      match(matching)
        .with(pattern, (payload) => payload)
        .otherwise(() => null),
    ).toEqual({ leaves: [1, 1] })
    expect(isMatching(pattern, mismatching)).toBe(false)
  })

  it('keeps capture-free matches run from predicates out of the outer attempt', () => {
    const count = 20_000
    const items = Array.from({ length: count }, (_, index) => index)
    const nested = (item: number) => isMatching(P.array({ a: P.number }), [{ a: item }])
    const pattern = { id: P.select('id'), items: P.array(P.when(nested)) }

    const started = performance.now()
    const payload = match({ id: 'list', items })
      .with(pattern, (selected) => selected)
      .otherwise(() => null)
    const elapsed = performance.now() - started

    expect(payload).toEqual({ id: 'list' })
    // Each predicate remembers a summary into the outer attempt, and lookups scan that list.
    // Unbounded, that is quadratic in the item count.
    expect(elapsed).toBeLessThan(MAX_PREDICATE_ATTEMPT_MS)
  })

  it('builds a fresh payload with named selections before collections', () => {
    const pattern = { id: P.select('id'), tags: P.array(P.collect('tags', P.string)) }
    const first = match({ id: 1, tags: ['a'] })
      .with(pattern, (payload) => payload)
      .otherwise(() => null)
    const second = match({ id: 2, tags: [] })
      .with(pattern, (payload) => payload)
      .otherwise(() => null)

    expect(first).toEqual({ id: 1, tags: ['a'] })
    expect(Object.keys(first ?? {})).toEqual(['id', 'tags'])
    expect(second).toEqual({ id: 2, tags: [] })
    expect(second).not.toBe(first)
  })

  it('stores selections named after inherited properties as own data properties', () => {
    const payload = match({ a: 'x', b: 'y' })
      .with({ a: P.select('toString'), b: P.select('constructor') }, (selected) => selected)
      .otherwise(() => null)

    expect(Object.getOwnPropertyDescriptor(payload, 'toString')).toEqual({
      configurable: true,
      enumerable: true,
      value: 'x',
      writable: true,
    })
    expect(Object.getOwnPropertyDescriptor(payload, 'constructor')?.value).toBe('y')
  })
})
