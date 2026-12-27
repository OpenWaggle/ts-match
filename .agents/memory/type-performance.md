# Type performance

How ts-match's type cost is measured and what the numbers were. Load it before changing `src/types/`, a public generic signature, `benchmarks/types/` or `benchmarks/type-budgets.json`, or when reading an old type-benchmark number.

## The old whole-repository number is not a budget

Before ADR 0004, `bun run bench:types` ran `tsc --extendedDiagnostics` over `tsconfig.type-bench.json` for the whole repository and printed about 6.04M instantiations, with no budget. That number mixes tests, type tests, scripts and the source compiled from `src/`, so it moves when unrelated files change and says nothing about what a consumer pays.

## The gate is per scenario, against `dist/`

The gate compiles each consumer scenario under `benchmarks/types/` on its own against the built `dist/*.d.ts` (what a user's compiler sees) and compares its instantiation count with `benchmarks/type-budgets.json`, which has one set of budgets per compiler major (`"6"`, `"7"`). Instantiations are deterministic for a given compiler version; check time and memory are reported only. Build first: a stale `dist/` measures the old types.

## Where ts-match pays more than ts-pattern

First measurements against `dist/` (instantiations, TS 7 / TS 6): an exhaustive `match` cost 1.14M / 4.0M at 25 variants against ts-pattern's 0.20M / 0.19M, and 100 variants hit TS2589 on TS 6 (then a `knownFailures` entry in `scripts/bench/type-scenarios.ts`). Most other scenarios cost 1.5–3x ts-pattern; the `import only` row (127k / 97k) is the fixed cost of checking the declarations, because scenarios run with `skipLibCheck` off. `benchmarks/results/types.json` holds the current numbers.

## Handler parameters behind `NoInfer` (issue #51)

The exhaustive cost was not the remaining-cases tracking. With handlers that ignore their argument, 25 `.with(...)` steps cost about 9k instantiations each. The cost came from inference into the handler's parameter type `HandlerInput<TRemaining, TPattern>`: TypeScript infers into both branches of a conditional target with `TPattern` still generic, so every `.with(...)` walked `HandlerInput` and `MatchedValue` against the remaining union. Around the seventh step of a 25-variant chain, the `ExcludePattern` branch of `MatchedExactValue` (`SafeExclude<TValue, CoveredValue<TValue, TInner>>`) added about 3M more on TS 6. Typing the parameter `NoInfer<HandlerInput<...>>` (`HandlerParameter`) took the 25-variant scenario to 274k / 244k (1.4x / 1.3x ts-pattern) and the 100-variant one to 1.94M / 1.91M, with no TS2589 on TS 6 or 7 (and on 5.9.3, checked once by hand). `NoInfer<TPattern>` inside `HandlerInput` did nothing. Trace a regression like this with a context-sensitive handler, `(value) => value.value`; `() => 1` hides it.

Two things #51 left alone. `matchBy(...).with(tags, handler)` types its handler `ExtractByPath<TRemaining, TPath, TTags[number]>`, the same shape, but its scenarios were already close to ts-pattern, so it is not wrapped. Rewriting the `SafeExclude` branch as `CoveredValue<TValue, TInner> extends infer TCovered ? SafeExclude<TValue, TCovered> : never` removed the 3M jump on its own, but with `NoInfer` in place it saved only about 0.2%, so it is not in. Reach for it if a generic instantiation of `MatchedValue` gets expensive again.

## The TypeScript floor is 6.0.2

`bun run test:type:compat` found that every 5.x release (5.4 to 5.9) fails the type tests: handler return literals widen to `string`. The README's old "5.4+ recommended" was wrong. Run diagnostics on another compiler with `bun scripts/check-diagnostics.ts --tsc <path>`.

## Small shape changes move every scenario

Measured while fixing #50 (instantiations, TS 6 / TS 7). Naming the inline mapped type in `RefineObject` (`RefinedProperties`) took `match-exhaustive-25` down about 3% / 2%. In `matchBy` path refinement, `[Extract<TTag, undefined>] extends [never]` cost about 2.8k / 6k in every scenario, `import-only` included, against `undefined extends TTag`. An `as`-filtered mapped type over an array's keys is expensive: `RefineObject` and `RefineExactObject` keep arrays on the plain homomorphic mapping.
