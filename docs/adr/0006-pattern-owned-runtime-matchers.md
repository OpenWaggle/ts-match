# ADR 0006: Pattern-owned runtime matchers

## Status

Accepted

## Context

Previously, `matchesPattern` in `src/runtime/index.ts` dispatched every `P.*` pattern object through `matchBuiltInPattern` (`src/runtime/built-ins.ts`, `primitive-built-ins.ts`, `record-built-ins.ts`, `map-set-structures.ts`, and regex/Temporal helpers in `core.ts`), an if-chain over every built-in pattern kind.

Because that central interpreter referenced every `P.*` kind, importing `{ match }`, `{ isMatching }`, or `{ assertMatching }` bundled ~7.6 kB minified (~1.7 kB gzip) of unused `P.*` runtime code even in programs that never imported `P` or only imported one or two named `p*` helpers. It also forced later branches of the if-chain (such as `P.record`, `P.map`, `P.set`, and `P.select`) to pay for checking every earlier kind at runtime.

## Decision

Each `P.*` helper attaches its own runtime matcher function directly to the frozen pattern object under a global symbol `PATTERN_MATCHER` (`Symbol.for('@openwaggle/ts-match.matcher')` in `src/patterns/token.ts`):

- `matchesPattern` only handles `PATTERN_MATCHER` dispatch, array/tuple patterns, plain object patterns, and `Object.is` literals. The central built-in interpreter files (`built-ins.ts`, `primitive-built-ins.ts`, `record-built-ins.ts`) are removed.
- Every `P.*` helper still carries its frozen `PATTERN_TOKEN` metadata properties so `preview()`, `PatternMismatchError`, and capture scanners keep full structural visibility.
- `PATTERN_MATCHER` stays runtime-only (not added to public `BuiltInPattern` types) so consumer type instantiations and `.d.ts` declaration emit do not change.
- Module-level helper constants (`pString`, `pNumber`, `pTemporalInstant`, etc.) keep `/* @__PURE__ */` factory calls with literal and function-identifier arguments so bundlers drop every unused `p*` helper and its matcher function.
- `scripts/no-cheating/ratchets.ts` supports explicit `budgetReasons` entries in JSON budget files (requiring a new or updated non-empty reason in the same diff) so intentional byte shifts from `{ match }` into `{ P }` and `{ p* }` are auditable while unreasoned budget increases remain blocked.

## Consequences

- `{ match }` drops by ~7.56 kB minified (~1.73 kB gzip), `{ isMatching }` by ~7.56 kB minified (~1.83 kB gzip), and `{ assertMatching }` by ~7.11 kB minified (~1.54 kB gzip).
- `{ P }`, `{ p* }`, and `subpath ./patterns` grow because they now own their runtime matchers (following the same architecture as `ts-pattern`, where `{ P }` is larger than `{ match }`).
- Runtime dispatch gets faster across pattern-heavy scenarios (for example `isMatching record` -34%, `array pattern` -20%, `isMatching primitive` -17%, `array collect` -9% on Node 24) because `matchesPattern` invokes the helper's matcher directly instead of walking a 25-branch kind chain.
- This lays the foundation for `#62` (loading `P.select` and `P.collect` capture bookkeeping only when those helpers are imported), which will further shrink both `{ match }` and capture-free `p*` helpers like `pArray` and `pOptional`.
