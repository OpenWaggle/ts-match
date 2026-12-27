# Limitations and tradeoffs

What ts-match does not do, or does differently from what you might expect. [`docs/design.md`](../design.md) records the design decisions behind them.

- **ESM first.** ESM imports are the primary path. CommonJS `require(...)` and TypeScript scripts in a package without a `type` field load a compatibility build through the export map.
- **Node 20 or later, TypeScript 6.0.2 or later.** Older runtimes are not targeted. On TypeScript 5.x, handler return literals widen to `string`; CI checks the 6.0.2 floor with `bun run test:type:compat`.
- **Larger than ts-pattern.** ts-match bundles bigger and instantiates more types than ts-pattern in most scenarios, and is slower in a few runtime scenarios. The [benchmarks page](../benchmarks.md) has the numbers.
- **The runtime owns Temporal.** Temporal helpers do not polyfill `globalThis.Temporal`; they match nothing until the runtime or your code provides the constructors.
- **No `P.select(...)` in repeated containers.** `P.array`, `P.nonEmptyArray`, `P.record`, `P.nonEmptyRecord`, `P.map` and `P.set` reject it because the capture would repeat. Use `P.collect(...)`.
- **`P.collect(...)` is not a filter.** The inner pattern must match every item; use `P.union(...)` when a container holds several allowed shapes.
- **`P.exclude(...)` cannot capture.** It would capture from a value that did not match.
- **`P.rest(...)` is tuple-only and must be last.** Misuse throws `TypeError` at runtime.
- **Object patterns use normal property lookup.** Getters run and can throw, and inherited properties can match.
- **`P.exact(...)` is not a graph matcher.** It is deep for object patterns and rejects extra required `Map` and `Set` entries, but it does not handle cycles.
- **A dot in a path means nesting.** Use a tuple path when a key contains `.` or is a symbol.
- **Object-map `.cases({...})` cannot hold every tag.** It cannot represent `null`, `undefined`, or keys that collide once normalized, such as `1` and `'1'`. Avoid a bare `__proto__:` key; write `['__proto__']`, or use `.cases((group) => [...])` or entries.
- **The exported `group(...)` infers less.** Use the callback `group` parameter for annotation-free grouped cases and partials.
