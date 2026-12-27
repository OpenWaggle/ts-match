# Runtime Module

Owns runtime Pattern evaluation for `match`, `isMatching`, and `assertMatching`.

Start here:

- `index.ts` is the runtime matching seam used by Matcher and Assertion helpers.
- `core.ts` owns object detection, Pattern detection, shared options, primitive comparison, and Temporal detection.
- `built-ins.ts` dispatches built-in Pattern helper matching.
- `primitive-built-ins.ts` owns primitive built-in Pattern checks.
- `record-built-ins.ts` owns record and non-empty record validation.
- `object-structures.ts` owns object, tuple, array, and rest matching.
- `map-set-structures.ts` owns map and set matching.
- `selection.ts` owns Selection and Collection capture runtime state.
- `pattern-cache.ts` owns the capture scan (`captureFlags`), WeakMap capture-summary and validation caching for frozen built-in patterns, and the summaries of mutable patterns kept for one match attempt.
- `selection-rules.ts` owns capture placement and usage validation. `P.collect(...)` placement is checked once per attempt before matching; `P.select(...)` placement is checked while matching.
- `mismatch.ts` owns lazy mismatch-path diagnostics for `PatternMismatchError`.
- `undefined-captures.ts` owns optional undefined capture behavior.

Do not put Pattern helper construction here; use `src/patterns/`.
