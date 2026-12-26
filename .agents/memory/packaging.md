# Packaging

Bundle size and package-shape facts. Load it before changing exports, subpaths, module-level code, `benchmarks/bundle-budgets.json`, or when comparing ts-match's size with ts-pattern.

## Bundle size against ts-pattern

Measured minified and tree-shaken with `Bun.build`, gzip, when the bundle budgets were set up (ts-match 1.8.0, ts-pattern 5.9.0):

| Import                 | ts-match | ts-pattern |
| ---------------------- | -------- | ---------- |
| `{ match }`            | 8.0 KB   | 1.8 KB     |
| Everything in the root | 13.2 KB  | 2.8 KB     |

ts-match is about four times bigger for `match` alone. ADR 0004 freezes the current sizes as budgets that only go down, and asks for an investigation of what makes up `match`'s 8 KB before a size target is set, because size and dispatch speed may trade against each other. `bun run bench:bundle` prints the current numbers.

`{ assertMatching }` costs about 2.4 kB gzip more than `{ isMatching }`, likely the error formatting.

## Named `p*` helpers tree-shake

A single named helper bundles to its own code: 130-290 B minified for most, `pCollect` about 410 B and `pMap` about 860 B for their argument checks (`bun run bench:bundle`, rows `{ pString }` and so on). `{ P }` still pulls in every helper. Two things keep it so in `src/patterns/`:

- Every module-level call is marked `/* @__PURE__ */`: the `P` object's `Object.freeze` and each helper constant (`primitive('string')`, `temporal('Instant')`, `kindPattern('nan')`). Without it the bundler keeps the call, and `P` keeps every helper it references.
- Pure calls take literal arguments only. `freezePattern({ [PATTERN_TOKEN]: 'nan' })` stays in every bundle even when marked pure: Bun cannot prove the computed key is side-effect free (rolldown, checked by hand for #52, behaves the same). Use `kindPattern(...)` or another wrapper that takes the literal.

`freezePattern` is `Object.freeze` itself, typed to keep the pattern type, so bundles carry no wrapper function.

Gzip and brotli budgets are exact, so a few bytes of extra code can push a compressed row over budget even when minified size drops: an added wrapper compresses worse than repeated inline literals. Check every row with `bench:bundle:check`, the `require()` row included, before choosing between equivalent forms. Two forms in `src/patterns/` exist only for those bytes: `pSet` builds one object with a ternary `mode` instead of two returns, and `P.any` points at `pWildcard` instead of its alias `pAny`. Reverting either pushes a compressed row over budget.

## Every type an inferred type names is exported

A consumer with `declaration: true` that exports `isMatching(...)`, a `P.*` pattern or an unfinished builder fails with TS2883 (an unexported type alias or interface) or TS2527 (an unexported `unique symbol`) when that type is reachable only through `dist/types/*`. Only names that survive into the printed type matter, not helpers in parameter positions or conditional branches that resolve. Exported for this reason (issue #55): `GuardedValue` (stays deferred while the guard's `TValue` is generic), `UnsetReturnType` (a type-only `declare const` plus its type, the default `TExpected` of every builder), `HomogeneousMapPattern` and `EntryMapPattern` (what `MapPattern` resolves to). Inlining `GuardedValue` does not help: `MatchedValue` partly evaluates and prints internals such as `IsUnsafe`. tsc names an emitted type only through a package entry point whose declarations are already in the consumer's program; it does not search `exports` for one. A consumer that imports only `/match` never loads `dist/index.d.ts`, so the root export alone still gives TS2883 there. Each subpath therefore re-exports the types its own results print: `/assertions` `GuardedValue`, `/match` and `/match-by` `UnsetReturnType`, `/group` `GroupEntry`. `/patterns` needs none: `dist/patterns/index.d.ts` references `import("../index.js")` types, which loads the root. `pack:check` compiles `type-tests/public-api/declaration-emit.typecheck.ts` (root and `/patterns` imports) and `declaration-emit-subpaths.typecheck.ts` (other subpaths only, never the root or `/patterns`), each in its own program, against the tarball with declaration emit on the pinned TypeScript 6 and `nodenext`; TypeScript 7.1.2 and `bundler` were checked by hand. The smoke then re-checks the emitted `.d.mts` files with `skipLibCheck: false`, so a printed name that does not resolve fails too. Add a line to a fixture for each new public function or builder.
