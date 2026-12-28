/**
 * Discriminant/path dispatch subpath (`@openwaggle/ts-match/match-by`).
 *
 * Use `matchBy(value, 'type')` for exhaustive discriminated-union dispatch,
 * `matcherBy<T>()('type')` for compiled O(1) hot-path dispatchers, and
 * `matchByAsync(source, path)` for promise-backed inputs.
 * Full guide: `node_modules/@openwaggle/ts-match/skills/ts-match/references/match-by.md`.
 *
 * @packageDocumentation
 */
export {}
import { SyncMatchByHandlerBuilderImpl } from './handler.js'
import { PromiseMatchByBuilderImpl } from './promise.js'
import { SyncMatchByBuilderImpl } from './sync.js'
import type { SyncMatchByHandlerBuilder } from './handler-builder.js'
import type { PromiseMatchByBuilder } from './promise-builder.js'
import type { SyncMatchByBuilder } from './sync-builder.js'
import type {
  MatchByPath,
  MatchByPathArgument,
  MatchPromiseResult,
  PropertyPath,
  UnsetReturnType,
} from '../types/index.js'

/**
 * Curried path selector returned by `matcherBy<TValue>()`.
 */
export interface MatchByHandlerFactory<TValue> {
  <const TPath extends MatchByPath<TValue>>(
    path: TPath & MatchByPathArgument<TValue, TPath>,
  ): SyncMatchByHandlerBuilder<TValue, TPath, TValue, never>
  <const TPath extends PropertyPath>(
    path: TPath & MatchByPathArgument<TValue, TPath>,
  ): SyncMatchByHandlerBuilder<TValue, TPath, TValue, never>
}

/**
 * Starts a synchronous discriminant matcher for `value` along `path`.
 *
 * Handlers receive the full narrowed input value. Supports direct keys, nested
 * dot paths, and tuple paths for symbol or dotted keys.
 *
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/match-by.md
 */
export function matchBy<const TValue, const TPath extends MatchByPath<TValue>>(
  value: TValue,
  path: TPath & MatchByPathArgument<TValue, TPath>,
): SyncMatchByBuilder<TValue, TPath, TValue, never>
export function matchBy<const TValue, const TPath extends PropertyPath>(
  value: TValue,
  path: TPath & MatchByPathArgument<TValue, TPath>,
): SyncMatchByBuilder<TValue, TPath, TValue, never>
export function matchBy(value: unknown, path: PropertyPath): unknown {
  return new SyncMatchByBuilderImpl(value, path)
}

/**
 * Starts a promise-aware discriminant matcher for a value, promise, or thenable.
 *
 * Paths, tags, case maps, and handlers all infer from `Awaited<TInput>`.
 *
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/promises.md#dispatch-on-a-promised-discriminant
 */
export function matchByAsync<const TInput, const TPath extends MatchByPath<Awaited<TInput>>>(
  value: TInput,
  path: TPath & MatchByPathArgument<Awaited<TInput>, TPath>,
): PromiseMatchByBuilder<TInput, TPath, Awaited<TInput>, never>
export function matchByAsync<const TInput, const TPath extends PropertyPath>(
  value: TInput,
  path: TPath & MatchByPathArgument<Awaited<TInput>, TPath>,
): PromiseMatchByBuilder<TInput, TPath, Awaited<TInput>, never>
export function matchByAsync(value: unknown, path: PropertyPath): unknown {
  return new PromiseMatchByBuilderImpl(value, path, [])
}

function createMatchByHandlerForPath(path: PropertyPath): unknown {
  return new SyncMatchByHandlerBuilderImpl(path, [])
}

/**
 * Starts a reusable compiled discriminant matcher builder for `TValue`.
 *
 * Call `matcherBy<Action>()('type')`, attach `.with(...)` or `.cases({...})`,
 * and receive a reusable `(value: Action) => Output` function with full
 * contextual handler inference and zero per-call builder allocation.
 */
export function matcherBy<TValue>(): MatchByHandlerFactory<TValue>
export function matcherBy(): unknown {
  return createMatchByHandlerForPath
}

export type MatchByFunction = typeof matchBy
export type MatchByAsyncFunction = typeof matchByAsync
export type MatcherByFunction = typeof matcherBy
export type { MatchByPath, MatchPromiseResult, UnsetReturnType }
export type { MatchByBuilder } from './types.js'
export type { PromiseMatchByBuilder } from './promise-builder.js'
export type { SyncMatchByBuilder } from './sync-builder.js'
export type { SyncMatchByHandlerBuilder } from './handler-builder.js'
