import { NonExhaustiveMatchError } from '../errors/index.js'
import { attemptMatch, attemptSingleMatch } from '../runtime/index.js'

export type UnknownHandler = (value: unknown) => unknown
export type UnknownPredicate = (value: unknown) => boolean

const MIN_WITH_ARGUMENTS = 2

export function assertFunction(value: unknown, label: string): asserts value is UnknownHandler & UnknownPredicate {
  if (typeof value !== 'function') throw new TypeError(`${label} must be a function.`)
}

export type StoredMatchClause =
  | {
      readonly type: 'pattern'
      readonly pattern: unknown
      readonly handler: UnknownHandler
    }
  | {
      readonly type: 'patterns'
      readonly patterns: readonly unknown[]
      readonly handler: UnknownHandler
    }
  | {
      readonly type: 'predicate'
      readonly predicate: UnknownPredicate
      readonly handler: UnknownHandler
    }

export const EMPTY_CLAUSES: readonly StoredMatchClause[] = []

/** Appends one validated clause to an immutable clause list without copying when empty. */
export function pushClause(clauses: readonly StoredMatchClause[], clause: StoredMatchClause) {
  return clauses.length === 0 ? [clause] : [...clauses, clause]
}

/** Validates a variadic `.with(...)` call and returns a new clause list with it appended. */
export function appendWithClause(
  clauses: readonly StoredMatchClause[],
  args: readonly unknown[],
  apiLabel: 'matchAsync(...).with(...)' | 'matcher().with(...)',
) {
  if (args.length < MIN_WITH_ARGUMENTS) throw new TypeError(`${apiLabel} requires a pattern and handler.`)

  const handler = args[args.length - 1]
  assertFunction(handler, `${apiLabel} handler`)
  const clause: StoredMatchClause =
    args.length === MIN_WITH_ARGUMENTS
      ? { type: 'pattern', pattern: args[0], handler }
      : { type: 'patterns', patterns: args.slice(0, -1), handler }
  return pushClause(clauses, clause)
}

/**
 * Evaluates stored clauses for compiled `matcher()` functions and for
 * `matchAsync(...)` terminals. Promise terminals call it inside `.then(...)`,
 * which already turns a throwing handler into a rejection and awaits a returned
 * thenable.
 */
export function evaluateClauses(
  value: unknown,
  clauses: readonly StoredMatchClause[],
  exhaustive: boolean,
  fallback: UnknownHandler | undefined,
): unknown {
  for (let index = 0; index < clauses.length; index += 1) {
    const clause = clauses[index]
    if (!clause) continue
    if (clause.type === 'predicate') {
      if (clause.predicate(value)) return clause.handler(value)
      continue
    }
    const attempt =
      clause.type === 'pattern' ? attemptSingleMatch(value, clause.pattern) : attemptMatch(value, clause.patterns)
    if (attempt.matched) return clause.handler(attempt.payload)
  }

  if (!exhaustive && fallback) return fallback(value)
  throw new NonExhaustiveMatchError(value, { matcher: 'match' })
}
