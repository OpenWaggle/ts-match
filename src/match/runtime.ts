import { NonExhaustiveMatchError } from '../errors/index.js'
import { safeResult } from '../promise/index.js'
import { attemptMatch, attemptSingleMatch } from '../runtime/index.js'
import type { SyncMatchHandlerBuilder } from './handler-builder.js'
import type { PromiseMatchBuilder } from './promise-builder.js'
import type { SyncMatchBuilder } from './sync-builder.js'

type UnknownHandler = (value: unknown) => unknown
type UnknownPredicate = (value: unknown) => boolean

type StoredMatchClause =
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

const MIN_WITH_ARGUMENTS = 2
const EMPTY_CLAUSES: readonly StoredMatchClause[] = []

/** Validates that an unknown runtime argument is callable before using it as a handler or predicate. */
function assertFunction(value: unknown, label: string): asserts value is UnknownHandler & UnknownPredicate {
  if (typeof value !== 'function') throw new TypeError(`${label} must be a function.`)
}

/** Appends one validated clause to an immutable clause list without copying when empty. */
function pushClause(clauses: readonly StoredMatchClause[], clause: StoredMatchClause): readonly StoredMatchClause[] {
  return clauses.length === 0 ? [clause] : [...clauses, clause]
}

/** Validates a variadic `.with(...)` call and returns a new clause list with it appended. */
function appendWithClause(
  clauses: readonly StoredMatchClause[],
  args: readonly unknown[],
  apiLabel: 'match.promise(...).with(...)' | 'match.handler().with(...)',
): readonly StoredMatchClause[] {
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
 * Evaluates stored clauses for compiled `match.handler()` functions and for
 * `match.promise(...)` terminals. Promise terminals call it inside `.then(...)`,
 * which already turns a throwing handler into a rejection and awaits a returned
 * thenable.
 */
function evaluateClauses(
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

/** Runtime implementation for synchronous match chains. */
class SyncMatchBuilderImpl {
  constructor(
    private readonly value: unknown,
    private readonly matched: boolean,
    private readonly output: unknown,
  ) {}

  with(...args: readonly unknown[]): unknown {
    if (args.length < MIN_WITH_ARGUMENTS) throw new TypeError('match(...).with(...) requires a pattern and handler.')

    const handler = args[args.length - 1]
    assertFunction(handler, 'match(...).with(...) handler')
    if (this.matched) return this

    if (args.length === MIN_WITH_ARGUMENTS) {
      const attempt = attemptSingleMatch(this.value, args[0])
      if (!attempt.matched) return this
      return new SyncMatchBuilderImpl(this.value, true, handler(attempt.payload))
    }

    for (let index = 0; index < args.length - 1; index += 1) {
      const attempt = attemptSingleMatch(this.value, args[index])
      if (attempt.matched) return new SyncMatchBuilderImpl(this.value, true, handler(attempt.payload))
    }
    return this
  }

  when(predicate: unknown, handler: unknown): unknown {
    assertFunction(predicate, 'match(...).when(...) predicate')
    assertFunction(handler, 'match(...).when(...) handler')
    if (this.matched || !predicate(this.value)) return this
    return new SyncMatchBuilderImpl(this.value, true, handler(this.value))
  }

  returnType(): unknown {
    return this
  }

  otherwise(handler: unknown): unknown {
    assertFunction(handler, 'match(...).otherwise(...) handler')
    if (this.matched) return this.output
    return handler(this.value)
  }

  exhaustive(): unknown {
    if (this.matched) return this.output
    throw new NonExhaustiveMatchError(this.value, { matcher: 'match' })
  }
}

/** Runtime implementation for reusable compiled `match.handler<T>()` matchers. */
class SyncMatchHandlerBuilderImpl {
  constructor(private readonly clauses: readonly StoredMatchClause[]) {}

  with(...args: readonly unknown[]): unknown {
    return new SyncMatchHandlerBuilderImpl(appendWithClause(this.clauses, args, 'match.handler().with(...)'))
  }

  when(predicate: unknown, handler: unknown): unknown {
    assertFunction(predicate, 'match.handler().when(...) predicate')
    assertFunction(handler, 'match.handler().when(...) handler')
    return new SyncMatchHandlerBuilderImpl(pushClause(this.clauses, { type: 'predicate', predicate, handler }))
  }

  returnType(): unknown {
    return this
  }

  otherwise(handler: unknown): (value: unknown) => unknown {
    assertFunction(handler, 'match.handler().otherwise(...) handler')
    return (value: unknown) => evaluateClauses(value, this.clauses, false, handler)
  }

  exhaustive(): (value: unknown) => unknown {
    return (value: unknown) => evaluateClauses(value, this.clauses, true, undefined)
  }
}

/** Runtime implementation for promise-aware match chains. */
class PromiseMatchBuilderImpl {
  constructor(
    private readonly input: unknown,
    private readonly clauses: readonly StoredMatchClause[],
  ) {}

  with(...args: readonly unknown[]): unknown {
    return new PromiseMatchBuilderImpl(this.input, appendWithClause(this.clauses, args, 'match.promise(...).with(...)'))
  }

  when(predicate: unknown, handler: unknown): unknown {
    assertFunction(predicate, 'match.promise(...).when(...) predicate')
    assertFunction(handler, 'match.promise(...).when(...) handler')
    return new PromiseMatchBuilderImpl(this.input, pushClause(this.clauses, { type: 'predicate', predicate, handler }))
  }

  returnType(): unknown {
    return this
  }

  otherwise(handler: unknown): Promise<unknown> {
    return Promise.resolve(this.input).then((value) => {
      assertFunction(handler, 'match.promise(...).otherwise(...) handler')
      return evaluateClauses(value, this.clauses, false, handler)
    })
  }

  safeOtherwise(handler: unknown): Promise<unknown> {
    return safeResult(() => this.otherwise(handler))
  }

  exhaustive(): Promise<unknown> {
    return Promise.resolve(this.input).then((value) => evaluateClauses(value, this.clauses, true, undefined))
  }

  safeExhaustive(): Promise<unknown> {
    return safeResult(() => this.exhaustive())
  }
}

export function createSyncMatchBuilder<const TValue>(value: TValue): SyncMatchBuilder<TValue, TValue, never>
export function createSyncMatchBuilder(value: unknown): unknown {
  return new SyncMatchBuilderImpl(value, false, undefined)
}

export function createSyncMatchHandlerBuilder<TValue>(): SyncMatchHandlerBuilder<TValue, TValue, never>
export function createSyncMatchHandlerBuilder(): unknown {
  return new SyncMatchHandlerBuilderImpl(EMPTY_CLAUSES)
}

export function createPromiseMatchBuilder<const TInput>(
  value: TInput,
): PromiseMatchBuilder<TInput, Awaited<TInput>, never>
export function createPromiseMatchBuilder(value: unknown): unknown {
  return new PromiseMatchBuilderImpl(value, EMPTY_CLAUSES)
}
