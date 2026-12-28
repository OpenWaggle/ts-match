# ADR 0008: Standalone `matcher`/`matcherBy` and `matchAsync`/`matchByAsync` Entry Points (v2)

- Status: Accepted
- Date: 2026-12-28
- Related: #53, #64, ADR 0004, ADR 0006, ADR 0007

## Context

In v1, `match` and `matchBy` attached `.promise` and `.handler` properties via `Object.assign(...)`. Because every property on the exported object is statically reachable whenever `match` or `matchBy` is imported, bundlers could not tree-shake the compiled-handler or promise-aware builders out of synchronous `{ match }` or `{ matchBy }` bundles (~2.1 kB minified / ~0.5 kB gzip in `{ match }`, and ~5.2 kB minified / ~1.2 kB gzip in `{ matchBy }`).

## Decision

Split the attached properties into standalone named exports in v2 (breaking change):

| v1 API                          | v2 API                       |
| ------------------------------- | ---------------------------- |
| `match.promise(source)`         | `matchAsync(source)`         |
| `match.handler<T>()`            | `matcher<T>()`               |
| `matchBy.promise(source, path)` | `matchByAsync(source, path)` |
| `matchBy.handler<T>()(path)`    | `matcherBy<T>()(path)`       |

All six functions are exported from the package root (`@openwaggle/ts-match`) and from their respective subpaths (`@openwaggle/ts-match/match` exports `match`, `matchAsync`, `matcher`; `@openwaggle/ts-match/match-by` exports `matchBy`, `matchByAsync`, `matcherBy`). `src/match/` splits synchronous `sync.ts` from `clauses.ts`, `handler.ts`, and `promise.ts`, mirroring `src/match-by/`. The ESLint rules (`prefer-match-by`, `no-inline-cases-in-loop`, `require-terminal`) track and recommend the six standalone exports.

## Consequences

- `{ match }` drops from ~8.7 kB minified / ~2.9 kB gzip to ~6.6 kB minified / ~2.4 kB gzip (-2.1 kB min / -0.5 kB gzip).
- `{ matchBy }` drops from ~15.0 kB minified / ~4.2 kB gzip to ~9.7 kB minified / ~3.0 kB gzip (-5.2 kB min / -1.2 kB gzip).
- `{ match, P }` and `{ match, matchBy, P }` also shrink because synchronous users no longer pull promise or compiled-handler code.
- This is a major breaking change (`feat(api)!:`), removing `.promise` and `.handler` from `match` and `matchBy`; existing v1 callers migrate by importing `matchAsync`, `matcher`, `matchByAsync`, or `matcherBy`.
