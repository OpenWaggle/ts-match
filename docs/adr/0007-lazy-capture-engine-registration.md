# ADR 0007: Lazy Capture Engine Registration for `P.select` and `P.collect`

- Status: Accepted
- Date: 2026-12-28
- Related: #53, #61, #62, ADR 0004, ADR 0006

## Context

After moving `P.*` runtime matchers onto pattern helpers (ADR 0006), `{ match }` still bundled ~10 kB minified (~2.6 kB gzip) of capture bookkeeping (`src/runtime/selection.ts`, `selection-rules.ts`, `undefined-captures.ts`, and `pattern-cache.ts`), and container helpers (`P.array`, `P.optional`, `P.exclude`, `P.record`, `P.map`, `P.set`, `P.tuple`) each pulled 3–7 kB minified of those modules even when a program never used `P.select(...)` or `P.collect(...)`.

## Decision

Introduce a tiny hook module (`src/runtime/capture-hook.ts`, ~60 B minified) holding an optional `CaptureEngine` reference, and move the concrete capture implementation into `src/runtime/capture-engine.ts`:

- `src/runtime/index.ts`, `object-structures.ts`, `map-set-structures.ts`, and all non-capture `P.*` helpers read `getCaptureEngine()` instead of importing `selection.ts`, `selection-rules.ts`, `undefined-captures.ts`, or `pattern-cache.ts` directly.
- `pSelect(...)` and `pCollect(...)` call `registerCaptureEngine(CAPTURE_ENGINE)` inside their function bodies (no module-level side effects, preserving `sideEffects: false` tree-shaking).
- Because a pattern cannot contain a `P.select(...)` or `P.collect(...)` instance until one of those functions has been called, `getCaptureEngine()` is normally defined before any capture pattern is matched. If a process's very first `P.select(...)` or `P.collect(...)` call happens lazily inside an object-pattern accessor getter during a match, `matchesPatternWithSelectionValidation` and `attemptSingleMatch` re-check `getCaptureEngine()` after evaluation and replay through the newly registered engine. An unvisited lazy getter (for example under an absent `P.optional(...)` or empty container before any capture helper has ever run) cannot register the engine until invoked.
- Match-time placement validation and error messages stay identical (`selection` is defined for every pattern containing captures, so container validation runs at the exact same point as before).

## Consequences

- `{ match }` drops from 5.45 kB to ~2.86 kB gzip (-2.59 kB), `{ isMatching }` drops from 3.52 kB to ~0.96 kB gzip (-2.56 kB), `{ assertMatching }` drops from 5.96 kB to ~3.57 kB gzip (-2.39 kB), and non-capture `p*` helpers (`pArray`, `pOptional`, `pExclude`, `pRecord`, `pMap`, `pSet`, `pTuple`, `pUnion`, `pIntersection`) each drop 0.2–2.2 kB gzip.
- Programs without captures skip `captureFlags` scanning entirely, cutting non-capture match latency by 30–50%.
- `{ pSelect }`, `{ pCollect }`, `{ P }`, and root-bundle combinations that include `P` carry `capture-engine.ts` and the `CaptureEngine` dispatch indirection; their bundle budgets are updated with explicit `budgetReasons`.
- Mixing a `P.select`/`P.collect` pattern created by a separate ESM/CJS copy of the library with a matcher from another copy that never initialized its own `capture-hook.js` is unsupported (standard dual-package boundary).
- Public types (`src/types/`) are untouched, so type-checking cost is unchanged.
