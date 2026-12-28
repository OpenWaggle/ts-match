import { isObject, readProperty, type PatternMatchFn } from '../runtime/core.js'
import type { BuiltInPattern, TemporalPatternKind } from '../types/index.js'
import { PATTERN_TOKEN } from './token.js'

type TemporalConstructor = abstract new (...args: never[]) => object

const TEMPORAL_KINDS: readonly Exclude<TemporalPatternKind, 'any'>[] = [
  'Instant',
  'PlainDate',
  'PlainTime',
  'PlainDateTime',
  'ZonedDateTime',
  'Duration',
  'PlainYearMonth',
  'PlainMonthDay',
]

export const matchWildcard: PatternMatchFn = () => true
export const matchString: PatternMatchFn = (_matcher, value) => typeof value === 'string'
export const matchNumber: PatternMatchFn = (_matcher, value) => typeof value === 'number'
export const matchBoolean: PatternMatchFn = (_matcher, value) => typeof value === 'boolean'
export const matchBigint: PatternMatchFn = (_matcher, value) => typeof value === 'bigint'
export const matchSymbol: PatternMatchFn = (_matcher, value) => typeof value === 'symbol'
export const matchNull: PatternMatchFn = (_matcher, value) => value === null
export const matchUndefined: PatternMatchFn = (_matcher, value) => value === undefined
export const matchNan: PatternMatchFn = (_matcher, value) => Number.isNaN(value)
export const matchFinite: PatternMatchFn = (_matcher, value) => typeof value === 'number' && Number.isFinite(value)
export const matchInteger: PatternMatchFn = (_matcher, value) => Number.isInteger(value)
export const matchDate: PatternMatchFn = (_matcher, value) => value instanceof Date && !Number.isNaN(value.getTime())
export const matchError: PatternMatchFn = (_matcher, value) => value instanceof Error
export const matchRegexp: PatternMatchFn = (_matcher, value) => value instanceof RegExp
export const matchNullish: PatternMatchFn = (_matcher, value) => value === null || value === undefined
export const matchFalsy: PatternMatchFn = (_matcher, value) => !value
export const matchTruthy: PatternMatchFn = (_matcher, value) => Boolean(value)

export const matchLiteralPattern: PatternMatchFn = (_matcher, value, pattern: BuiltInPattern) =>
  pattern[PATTERN_TOKEN] === 'literal' && Object.is(value, pattern.literal)

/** Matches a string with a regular expression without leaking `lastIndex` changes. */
export const matchRegexPattern: PatternMatchFn = (_matcher, value, pattern: BuiltInPattern) => {
  if (pattern[PATTERN_TOKEN] !== 'regex' || typeof value !== 'string') return false
  const { regex } = pattern
  const lastIndexDescriptor = Object.getOwnPropertyDescriptor(regex, 'lastIndex')
  if (lastIndexDescriptor?.writable !== true) return new RegExp(regex.source, regex.flags).test(value)

  const originalLastIndex = regex.lastIndex
  regex.lastIndex = 0
  try {
    return regex.test(value)
  } finally {
    regex.lastIndex = originalLastIndex
  }
}

function isTemporalConstructor(value: unknown): value is TemporalConstructor {
  return typeof value === 'function'
}

function getTemporalConstructor(temporalKind: Exclude<TemporalPatternKind, 'any'>): TemporalConstructor | undefined {
  const temporal: unknown = Reflect.get(globalThis, 'Temporal')
  if (!isObject(temporal)) return undefined
  const constructor = readProperty(temporal, temporalKind)
  return isTemporalConstructor(constructor) ? constructor : undefined
}

function temporalInstanceOf(value: unknown, constructor: TemporalConstructor) {
  try {
    return value instanceof constructor
  } catch {
    return false
  }
}

function matchesTemporalKind(value: unknown, temporalKind: Exclude<TemporalPatternKind, 'any'>) {
  const constructor = getTemporalConstructor(temporalKind)
  return constructor === undefined ? false : temporalInstanceOf(value, constructor)
}

export const matchSpecificTemporal: PatternMatchFn = (_matcher, value, pattern: BuiltInPattern) => {
  if (pattern[PATTERN_TOKEN] !== 'temporal' || pattern.temporal === 'any') return false
  return matchesTemporalKind(value, pattern.temporal)
}

export const matchAnyTemporal: PatternMatchFn = (_matcher, value) =>
  TEMPORAL_KINDS.some((kind) => matchesTemporalKind(value, kind))
