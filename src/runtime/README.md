# Runtime Module

Owns structural runtime evaluation (literals, arrays/tuples, plain objects), shared collection/capture primitives, and mismatch diagnostics for `match`, `isMatching`, and `assertMatching`. Built-in `P.*` helper matchers live alongside their constructors in `src/patterns/` (ADR 0006).

Start here:

- `index.ts` is the runtime matching seam used by Matcher and Assertion helpers; dispatches `P.*` helpers through `PATTERN_MATCHER` and delegates to the capture engine only when registered via `capture-hook.ts` (ADR 0007).
- `capture-hook.ts` owns the minimal lazy `CaptureEngine` registration seam (~60 B) so non-capture bundles drop `selection.ts`, `selection-rules.ts`, `undefined-captures.ts`, and `pattern-cache.ts`.
- `capture-engine.ts` wires the concrete `CaptureEngine` registered lazily by `P.select(...)` and `P.collect(...)`.
- `core.ts` owns object detection, Pattern detection (`isPattern`, `isMatchablePattern`), shared match options, and `PatternMatchFn` types.
- `object-structures.ts` owns object, tuple, rest, and plain record matching primitives.
- `map-set-structures.ts` owns Map and Set matching primitives imported only by `src/patterns/collections.ts`.
- `selection.ts` owns Selection and Collection capture runtime state.
- `pattern-cache.ts` owns the capture scan (`captureFlags`), WeakMap capture-summary and validation caching for frozen built-in patterns, and the summaries of mutable patterns kept for one match attempt.
- `selection-rules.ts` owns capture placement and usage validation. `P.collect(...)` placement is checked once per attempt before matching; `P.select(...)` placement is checked while matching.
- `mismatch.ts` owns lazy mismatch-path diagnostics for `PatternMismatchError`.
- `undefined-captures.ts` owns optional undefined capture behavior.

Do not put Pattern helper construction or central `P.*` if-chains here; put each helper's matcher with its constructor in `src/patterns/`.
