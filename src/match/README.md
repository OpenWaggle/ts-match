# Match Module

Owns the structural `match(value)` Matcher, reusable `matcher<T>()` Compiled handler, and `matchAsync(value)` Promise builder seam.

Start here:

- `index.ts` exposes the standalone `match`, `matchAsync`, and `matcher` entry points and subpath types (ADR 0008).
- `sync.ts` owns synchronous `match(...)` evaluation so sync bundles stay decoupled from stored-clause and promise machinery.
- `clauses.ts` owns shared stored-clause evaluation used by `matcher` and `matchAsync`.
- `handler.ts` and `handler-builder.ts` own reusable compiled `matcher<T>()` builders.
- `promise.ts` and `promise-builder.ts` own promise-aware `matchAsync(...)` builders and safe terminals.
- `sync-builder.ts` models synchronous Matcher chaining.
- `__tests__/` and `__typecheck__/` contain runtime and type tests for this module.

Do not put `matchBy` Case dispatch here; use `src/match-by/`.
