# Patterns Module

Owns the `P` namespace, named `p*` Pattern helpers, Pattern helper object construction, and each helper's pattern-owned runtime matcher (ADR 0006).

Start here:

- `index.ts` exposes the public Pattern helper surface.
- `token.ts` owns the global `PATTERN_TOKEN` and `PATTERN_MATCHER` runtime symbols.
- `base.ts` owns Pattern freezing and small helper constants.
- `primitive-matchers.ts` owns standalone runtime matcher functions for primitive, literal, regex, date, error, and Temporal helpers.
- `primitives.ts` owns primitive, literal, regex, date, error, and Temporal Pattern helpers (`/* @__PURE__ */` so unused `p*` helpers tree-shake).
- `combinators.ts` owns union, intersection, exclude, optional, and repeated array helpers and their matchers.
- `collections.ts` owns Map and Set Pattern helpers and their matchers.
- `selection.ts` owns guards, instance checks, Selection, Collection capture (which lazily register `CAPTURE_ENGINE` per ADR 0007), records, and non-empty records and their matchers.
- `tuple-exact.ts` owns tuple, rest, and exact Pattern helpers and their matchers.
- `arguments.ts` owns helper argument types.

Keep shared structural/capture primitives in `src/runtime/`; attach each `P.*` helper's matcher to the pattern object via `PATTERN_MATCHER`.
