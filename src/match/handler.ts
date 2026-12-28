import {
  appendWithClause,
  assertFunction,
  EMPTY_CLAUSES,
  evaluateClauses,
  pushClause,
  type StoredMatchClause,
} from './clauses.js'
import type { SyncMatchHandlerBuilder } from './handler-builder.js'

/** Runtime implementation for reusable compiled `matcher<T>()` matchers. */
class SyncMatchHandlerBuilderImpl {
  constructor(private readonly clauses: readonly StoredMatchClause[]) {}

  with(...args: readonly unknown[]): unknown {
    return new SyncMatchHandlerBuilderImpl(appendWithClause(this.clauses, args, 'matcher().with(...)'))
  }

  when(predicate: unknown, handler: unknown): unknown {
    assertFunction(predicate, 'matcher().when(...) predicate')
    assertFunction(handler, 'matcher().when(...) handler')
    return new SyncMatchHandlerBuilderImpl(pushClause(this.clauses, { type: 'predicate', predicate, handler }))
  }

  returnType(): unknown {
    return this
  }

  otherwise(handler: unknown): (value: unknown) => unknown {
    assertFunction(handler, 'matcher().otherwise(...) handler')
    return (value: unknown) => evaluateClauses(value, this.clauses, false, handler)
  }

  exhaustive(): (value: unknown) => unknown {
    return (value: unknown) => evaluateClauses(value, this.clauses, true, undefined)
  }
}

export function createSyncMatchHandlerBuilder<TValue>(): SyncMatchHandlerBuilder<TValue, TValue, never>
export function createSyncMatchHandlerBuilder(): unknown {
  return new SyncMatchHandlerBuilderImpl(EMPTY_CLAUSES)
}
