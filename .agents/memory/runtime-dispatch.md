# Runtime dispatch

Where ts-match's runtime is slower than ts-pattern or than native code, and why. Load it before changing `src/runtime/`, matcher builders, `.cases(...)`, `benchmarks/runtime-*.json`, or the `no-inline-cases-in-loop` ESLint rule.

## Slower than ts-pattern: the exceptions list

`benchmarks/runtime-exceptions.json` (a list that may only shrink: ADR 0004, `no-cheating/only-shrinks`) started with five scenarios, each with a cap: tuple pattern, `match.promise` object pattern, anonymous `P.select`, named selects and `P.collect` on arrays. Selection and collection bookkeeping on the match path is the likely cause of the last three. The tuple entry came from `bench:compare`, which runs on Bun (JavaScriptCore); every Node lane measured 0.26–0.83x, so it was removed after the first CI run. `bench:compare` numbers are not Node numbers. The other four are tracked in #54.

The ratio budgets (`benchmarks/runtime-budgets.json`) are twice the median of the first Node 24 CI run (Linux x64), the larger where the macOS figure was higher. Shared runners are noisy: that run measured discriminant dispatch at 38x native, against 15–20x on the Node 20 and 22 lanes of the same commit. To recalibrate, run `bun run bench:runtime -- --propose` in the Node 24 lane and take the printed JSON.

## Inline `.cases({...})` rebuilds its map on every call

`matchBy(value, path).cases({...})` with the object literal written inline builds the case map, its handlers and its lookup structure, and validates them, on every call; the same map hoisted out of the loop pays that once. The measured gap is not stable: one run of `bun benchmarks/native.ts` (Bun 1.5.0, Apple silicon, loaded machine) gave 163 ns per call inline against 21 ns hoisted, and a later run on the same machine gave 29 ns against 24 ns. An older figure of "about 160x native" cited a `benchmarks/budgets.json` that no longer exists. Treat the allocation, not a ratio, as the reason. Hence the public `no-inline-cases-in-loop` ESLint rule, which flags inline `.cases({...})` and `.partial({...})` inside loops and array callbacks and points to `matchBy.handler<T>()(path)`. Hot paths in the library itself follow the same rule: build once, call many times.
