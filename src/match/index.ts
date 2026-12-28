/**
 * Structural pattern matching subpath (`@openwaggle/ts-match/match`).
 *
 * Use `match(value)` for synchronous structural/tuple/capture matching, `matcher<T>()`
 * for reusable compiled matchers, and `matchAsync(source)` when the input itself may be
 * promise-backed.
 * Full guide: `node_modules/@openwaggle/ts-match/skills/ts-match/SKILL.md`.
 *
 * @packageDocumentation
 */
export {}
import { createSyncMatchHandlerBuilder } from './handler.js'
import { createPromiseMatchBuilder } from './promise.js'
import { createSyncMatchBuilder } from './sync.js'
import type { SyncMatchHandlerBuilder } from './handler-builder.js'
import type { PromiseMatchBuilder } from './promise-builder.js'
import type { SyncMatchBuilder } from './sync-builder.js'
import type { MatchPromiseResult, MatchedValue, UnsetReturnType } from '../types/index.js'

/**
 * Starts a synchronous fluent pattern match for a value.
 *
 * Use structural patterns and `P.*` helpers to narrow handler inputs without
 * casts. Use `matchAsync(...)` for promise-backed sources and `matcher<T>()`
 * for reusable compiled matchers.
 *
 * @param value - Runtime value to match while preserving its TypeScript type.
 * @returns A synchronous match builder.
 * @example
 * ```ts
 * const label = match(event)
 *   .with({ type: 'ready' }, () => 'Ready')
 *   .with({ type: 'failed' }, ({ message }) => message)
 *   .exhaustive()
 * ```
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/getting-started.md#match-a-value
 */
export function match<const TValue>(value: TValue): SyncMatchBuilder<TValue, TValue, never> {
  return createSyncMatchBuilder(value)
}

/**
 * Starts a promise-aware fluent match chain for a value, promise, or thenable.
 *
 * Handlers receive `Awaited<TInput>`, terminals return promises, and safe
 * terminals are available only on promise builders.
 *
 * @param value - Runtime value, promise, thenable, or maybe-promise source.
 * @returns A promise-aware match builder.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/promises.md#match-a-promised-value
 */
export function matchAsync<const TInput>(value: TInput): PromiseMatchBuilder<TInput, Awaited<TInput>, never> {
  return createPromiseMatchBuilder(value)
}

/**
 * Starts a reusable matcher builder whose terminal returns a compiled `(value: TValue) => TOutput` function.
 *
 * Use this when the same matcher runs across many items (for example in
 * `items.map(...)`, event listeners, or hot loops) and you want zero per-call
 * builder allocation without giving up contextual handler inference.
 *
 * @typeParam TValue - Input value type accepted by the compiled matcher function.
 * @returns A reusable match handler builder.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/getting-started.md#reuse-a-matcher
 */
export function matcher<TValue>(): SyncMatchHandlerBuilder<TValue, TValue, never> {
  return createSyncMatchHandlerBuilder<TValue>()
}

/** Function type of synchronous `match`. */
export type MatchFunction = typeof match

/** Function type of promise-aware `matchAsync`. */
export type MatchAsyncFunction = typeof matchAsync

/** Function type of reusable compiled `matcher`. */
export type MatcherFunction = typeof matcher

/** Advanced helper types re-exported from the `match` subpath. */
export type { PromiseMatchBuilder } from './promise-builder.js'
export type { SyncMatchBuilder } from './sync-builder.js'
export type { SyncMatchHandlerBuilder } from './handler-builder.js'
export type { MatchedValue, MatchPromiseResult, UnsetReturnType }
