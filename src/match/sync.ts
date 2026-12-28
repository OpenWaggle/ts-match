import { NonExhaustiveMatchError } from '../errors/index.js'
import { attemptSingleMatch } from '../runtime/index.js'
import type { SyncMatchBuilder } from './sync-builder.js'

type UnknownHandler = (value: unknown) => unknown
type UnknownPredicate = (value: unknown) => boolean

const MIN_WITH_ARGUMENTS = 2

function assertFunction(value: unknown, label: string): asserts value is UnknownHandler & UnknownPredicate {
  if (typeof value !== 'function') throw new TypeError(`${label} must be a function.`)
}

/** Runtime implementation for synchronous `match(...)` chains. */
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

export function createSyncMatchBuilder<const TValue>(value: TValue): SyncMatchBuilder<TValue, TValue, never>
export function createSyncMatchBuilder(value: unknown): unknown {
  return new SyncMatchBuilderImpl(value, false, undefined)
}
