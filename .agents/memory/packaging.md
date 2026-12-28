# Packaging

Bundle size and package-shape facts. Load it before changing exports, subpaths, module-level code, `benchmarks/bundle-budgets.json`, or when comparing ts-match's size with ts-pattern.

## Bundle size against ts-pattern

Measured minified and tree-shaken with `Bun.build`, gzip, when the bundle budgets were set up (ts-match 1.8.0, ts-pattern 5.9.0):

| Import                 | ts-match | ts-pattern |
| ---------------------- | -------- | ---------- |
| `{ match }`            | 8.0 KB   | 1.8 KB     |
| Everything in the root | 13.2 KB  | 2.8 KB     |

ts-match started about four times bigger for `match` alone; after #63, #61 (ADR 0006), #62 (ADR 0007), and #64 (ADR 0008), `{ match }` is ~2.4 kB gzip (~1.3x ts-pattern), `{ matchBy }` is ~3.0 kB gzip, and `{ isMatching }` is ~0.97 kB gzip (smaller than ts-pattern's 1.5 kB). ADR 0004 freezes the current sizes as budgets that only go down unless an intentional shift records a `budgetReasons` entry. `bun run bench:bundle` prints the current numbers, and `bun run bench:bundle -- --modules '{ match }'` lists a bundle's modules with their minified bytes.

## What `match` is made of

ADR 0004 asked for this investigation (#53) before a size target is set; the target is still open. Each part's size is what `{ match }` loses when that part is stubbed out of a copy of `dist/` and rebuilt the way `bench:bundle` builds the `{ match }` entry (`Bun.build`, ESM, browser target, minified; gzip level 9). The last row is not a loss: it is what stays when all four parts are stubbed. Parts share code, so the rows do not add up to the total exactly, and a row can be larger or smaller than the sum of its modules in `--modules`. A stub also drops code outside the part's modules that only the part reaches (built-in kinds: 7.7 kB against 6.1 kB of modules), and keeps the bits of the part's modules that another part still calls (`P.select` bookkeeping: 12.1 kB against 12.2 kB, about 0.1 kB kept). Gzip compresses across modules and Bun's metafile gives minified bytes only, so `--modules` cannot split gzip. After the cuts of #53, `{ match }` was 28.7 kB minified, 7.6 kB gzip, and #54's capture scanning then took it to 27.6 kB and 7.6 kB. The table was measured before #54:

| Part                                                        | Modules                                                                                                                                            | Minified | Gzip   | Follow-up                      |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ------ | ------------------------------ |
| `P.select` / `P.collect` bookkeeping                        | `runtime/selection`, `selection-rules`, `undefined-captures`, `pattern-cache` (`capture-hook` lazily loads via `pSelect`/`pCollect`, -2.6 kB gzip) | 12.1 kB  | 2.9 kB | #62 (done: ADR 0007)           |
| Built-in `P.*` kinds, pattern-owned matchers (ADR 0006)     | moved to `patterns/` via `PATTERN_MATCHER` (-7.6 kB min / -1.7 kB gzip from `{ match }`)                                                           | 7.7 kB   | 1.8 kB | #61 (done: ADR 0006)           |
| `NonExhaustiveMatchError` preview                           | `errors/preview` (`previewValue` drops `P.*` pattern printer in #63)                                                                               | 3.5 kB   | 1.1 kB | #63 (done: value-only preview) |
| `matchAsync` / `matcher` and `matchByAsync` / `matcherBy`   | split into standalone exports in v2 (ADR 0008, -0.5 kB gzip from `{ match }`, -1.2 kB gzip from `{ matchBy }`)                                     | 2.3 kB   | 0.5 kB | #64 (done: ADR 0008)           |
| Sync builder, object, tuple and literal matching, the error | the rest                                                                                                                                           | 2.9 kB   | 1.1 kB |                                |

ts-pattern's `match` is small because each `P.*` object carries its own matcher, so `match` only knows literals, objects and arrays. Each follow-up needs a product, API or dispatch-speed decision. #53 itself took only cuts without one: promise terminals reuse the sync clause loop (inside `.then` a throwing handler already rejects), the preview prints patterns from a table instead of an if-chain, and one container validator replaces six copies.

`{ assertMatching }` costs about 2.2 kB gzip more than `{ isMatching }`: `runtime/mismatch` (3.7 kB minified), the error preview and `PatternMismatchError`.

## Named `p*` helpers tree-shake

A single named helper bundles only its own constructor and matcher (`pString`/`pNumber` ~250 B min; container helpers ~340 B–2.0 kB min; only `pSelect` and `pCollect` pull the capture engine per ADR 0007). `{ P }` still pulls in every helper. Two things keep it so in `src/patterns/`:

- Every module-level call is marked `/* @__PURE__ */`: the `P` object's `Object.freeze` and each helper constant (`primitive('string', matchString)`, `temporal('Instant')`, `kindPattern('nan', matchNan)`). Without it the bundler keeps the call, and `P` keeps every helper it references.
- Pure calls take literal or function-identifier arguments only. `freezePattern({ [PATTERN_TOKEN]: 'nan' })` stays in every bundle even when marked pure: Bun cannot prove the computed key is side-effect free (rolldown, checked by hand for #52, behaves the same). Use `kindPattern(...)` or another wrapper that takes the literal.
- Intentional budget shifts (such as moving code from `{ match }` into `{ P }`/`{ p* }`) record an entry under `budgetReasons` in `benchmarks/*-budgets.json`; `scripts/no-cheating/ratchets.ts` blocks any unreasoned or stale-reasoned raise.

`freezePattern` is `Object.freeze` itself, typed to keep the pattern type, so bundles carry no wrapper function.

Gzip and brotli budgets are exact, so a few bytes of extra code can push a compressed row over budget even when minified size drops: an added wrapper compresses worse than repeated inline literals. Check every row with `bench:bundle:check`, the `require()` row included, before choosing between equivalent forms. Two forms in `src/patterns/` exist only for those bytes: `pSet` builds one object with a ternary `mode` instead of two returns, and `P.any` points at `pWildcard` instead of its alias `pAny`. Reverting either pushes a compressed row over budget.

## Every type an inferred type names is exported

A consumer with `declaration: true` that exports `isMatching(...)`, a `P.*` pattern or an unfinished builder fails with TS2883 (an unexported type alias or interface) or TS2527 (an unexported `unique symbol`) when that type is reachable only through `dist/types/*`. Only names that survive into the printed type matter, not helpers in parameter positions or conditional branches that resolve. Exported for this reason (issue #55): `GuardedValue` (stays deferred while the guard's `TValue` is generic), `UnsetReturnType` (a type-only `declare const` plus its type, the default `TExpected` of every builder), `HomogeneousMapPattern` and `EntryMapPattern` (what `MapPattern` resolves to). Inlining `GuardedValue` does not help: `MatchedValue` partly evaluates and prints internals such as `IsUnsafe`. tsc names an emitted type only through a package entry point whose declarations are already in the consumer's program; it does not search `exports` for one. A consumer that imports only `/match` never loads `dist/index.d.ts`, so the root export alone still gives TS2883 there. Each subpath therefore re-exports the types its own results print: `/assertions` `GuardedValue`, `/match` and `/match-by` `UnsetReturnType`, `/group` `GroupEntry`. `/patterns` needs none: `dist/patterns/index.d.ts` references `import("../index.js")` types, which loads the root. `pack:check` compiles `type-tests/public-api/declaration-emit.typecheck.ts` (root and `/patterns` imports) and `declaration-emit-subpaths.typecheck.ts` (other subpaths only, never the root or `/patterns`), each in its own program, against the tarball with declaration emit on the pinned TypeScript 6 and `nodenext`; TypeScript 7.1.2 and `bundler` were checked by hand. The smoke then re-checks the emitted `.d.mts` files with `skipLibCheck: false`, so a printed name that does not resolve fails too. Add a line to a fixture for each new public function or builder.
