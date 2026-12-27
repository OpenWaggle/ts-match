import { describe, expect, it } from 'vitest'
import { match } from '../../match/index.js'
import { P } from '../../patterns/index.js'
import { closeAttemptSummaries, getPatternCaptureSummary, openAttemptSummaries } from '../pattern-cache.js'

/** A mutable pattern that counts how often a scan reads its one property. */
function countingPattern() {
  const pattern = { reads: 0 }
  Object.defineProperty(pattern, 'value', {
    enumerable: true,
    get() {
      pattern.reads += 1
      return P.select('value')
    },
  })
  return pattern
}

describe('attempt summaries', () => {
  it('scans a mutable pattern once per attempt', () => {
    const pattern = countingPattern()
    const outer = openAttemptSummaries()
    try {
      expect(getPatternCaptureSummary(pattern).hasSelect).toBe(true)
      expect(getPatternCaptureSummary(pattern).hasSelect).toBe(true)
    } finally {
      closeAttemptSummaries(outer)
    }
    expect(pattern.reads).toBe(1)

    getPatternCaptureSummary(pattern)
    expect(pattern.reads).toBe(2)
  })

  it('stops remembering once an attempt holds its bound', () => {
    const pattern = countingPattern()
    const outer = openAttemptSummaries()
    try {
      for (let index = 0; index < 100; index += 1) getPatternCaptureSummary({ item: P.select('item') })
      getPatternCaptureSummary(pattern)
      getPatternCaptureSummary(pattern)
    } finally {
      closeAttemptSummaries(outer)
    }
    expect(pattern.reads).toBe(2)
  })

  it('keeps the outer attempt remembering after a nested attempt closes', () => {
    const before = countingPattern()
    const after = countingPattern()
    const outer = openAttemptSummaries()
    try {
      getPatternCaptureSummary(before)
      const inner = openAttemptSummaries()
      closeAttemptSummaries(inner)
      getPatternCaptureSummary(before)
      getPatternCaptureSummary(after)
      getPatternCaptureSummary(after)
    } finally {
      closeAttemptSummaries(outer)
    }
    expect([before.reads, after.reads]).toEqual([1, 1])
  })

  it('closes the attempt when matching throws', () => {
    const throwing = {
      list: P.array({ name: P.collect('names', P.string) }),
      check: P.when(() => {
        throw new Error('predicate failed')
      }),
    }
    expect(() =>
      match({ list: [], check: 1 })
        .with(throwing, () => 1)
        .otherwise(() => 0),
    ).toThrow('predicate failed')

    const pattern = countingPattern()
    getPatternCaptureSummary(pattern)
    getPatternCaptureSummary(pattern)
    expect(pattern.reads).toBe(2)
  })
})
