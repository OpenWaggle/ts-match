# Runtime dispatch

Where ts-match's runtime is slower than ts-pattern or than native code, and why. Load it before changing `src/runtime/`, matcher builders, `.cases(...)`, `benchmarks/runtime-*.json`, or the `no-inline-cases-in-loop` ESLint rule.

## Slower than ts-pattern: the exceptions list

`benchmarks/runtime-exceptions.json` (a list that may only shrink: ADR 0004, `no-cheating/only-shrinks`) started with five scenarios, each with a cap. The tuple entry came from `bench:compare`, which runs on Bun (JavaScriptCore); every Node lane measured 0.26–0.83x, so it was removed after the first CI run. `bench:compare` numbers are not Node numbers. #71 removed three more (promise object pattern, anonymous select, named selects) and lowered the `array collect` cap from 4x to 1.5x.

The capture scenarios were slow because a pattern with `P.select` or `P.collect` was scanned several times per match, and a mutable pattern (any inline literal) cannot be cached across calls. Now one scanner returns capture flags, select-only patterns skip the up-front scan, and a match attempt remembers the summary of each mutable subpattern (`openAttemptSummaries` in `src/runtime/pattern-cache.ts`). Inside an attempt, asking `getPatternCaptureSummary` again for the same mutable subpattern is a lookup; outside one, every call scans.

`array collect` is bimodal (1.01–1.11x on Node 24 CI). The harness runs a full GC before each sample. When no `P.select` or `P.collect` instance survives that GC, V8 drops their shared frozen hidden class and deoptimizes every function that embedded it ("embedded weak objects cleared" in `--trace-deopt`). Keeping one select-shaped instance alive brings it to about 0.65x locally. `P.select()` returning one shared frozen instance would do that, but it grows `{ P }`, whose bundle budget is exact. Tracked in #72.

The ratio budgets (`benchmarks/runtime-budgets.json`) are twice the median of the first Node 24 CI run (Linux x64), the larger where the macOS figure was higher. Shared runners are noisy: that run measured discriminant dispatch at 38x native, against 15–20x on the Node 20 and 22 lanes of the same commit. To recalibrate, run `bun run bench:runtime -- --propose` in the Node 24 lane and take the printed JSON. The CI job runs `--check`, which prints the same medians: twice a median, rounded up to 0.5, is what `--propose` prints. #71 set the three capture budgets that way from the highest of three Node 24 runs.

## Inline `.cases({...})` costs about 160x native

`matchBy(value, path).cases({...})` with the object literal written inline builds the case map, and its lookup structure, on every call. In the native benchmark that scenario ran about 160 times slower than the handwritten baseline, while the same map hoisted out of the loop was close to it (`benchmarks/budgets.json` had 6,500 ns/op against 500 ns/op for the hoisted map). Hence the public `no-inline-cases-in-loop` ESLint rule, which flags inline `.cases({...})` and `.partial({...})` inside loops and array callbacks and points to `matchBy.handler<T>()(path)`. Hot paths in the library itself follow the same rule: build once, call many times.
