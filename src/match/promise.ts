import { safeResult } from '../promise/index.js'
import {
  appendWithClause,
  assertFunction,
  EMPTY_CLAUSES,
  evaluateClauses,
  pushClause,
  type StoredMatchClause,
} from './clauses.js'
import type { PromiseMatchBuilder } from './promise-builder.js'

/** Runtime implementation for promise-aware `matchAsync(...)` chains. */
class PromiseMatchBuilderImpl {
  constructor(
    private readonly input: unknown,
    private readonly clauses: readonly StoredMatchClause[],
  ) {}

  with(...args: readonly unknown[]): unknown {
    return new PromiseMatchBuilderImpl(this.input, appendWithClause(this.clauses, args, 'matchAsync(...).with(...)'))
  }

  when(predicate: unknown, handler: unknown): unknown {
    assertFunction(predicate, 'matchAsync(...).when(...) predicate')
    assertFunction(handler, 'matchAsync(...).when(...) handler')
    return new PromiseMatchBuilderImpl(this.input, pushClause(this.clauses, { type: 'predicate', predicate, handler }))
  }

  returnType(): unknown {
    return this
  }

  otherwise(handler: unknown): Promise<unknown> {
    return Promise.resolve(this.input).then((value) => {
      assertFunction(handler, 'matchAsync(...).otherwise(...) handler')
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

export function createPromiseMatchBuilder<const TInput>(
  value: TInput,
): PromiseMatchBuilder<TInput, Awaited<TInput>, never>
export function createPromiseMatchBuilder(value: unknown): unknown {
  return new PromiseMatchBuilderImpl(value, EMPTY_CLAUSES)
}
