# Migrating from ts-pattern

ts-match started from the ideas in [ts-pattern](https://github.com/gvergnaud/ts-pattern), and most ts-pattern code ports by changing the import. This guide lists what keeps its name, what changes, and what ts-match adds. It was checked against ts-pattern 5.9.0.

Know the cost before you switch. ts-match is larger and makes the compiler do more work: `{ match }` bundles to several times ts-pattern's gzip size, and most type scenarios instantiate more types. It is also slower than ts-pattern in a few runtime scenarios. The [benchmarks page](../benchmarks.md) has the numbers. In exchange you get `matchBy`, promise matching, compiled handlers, `assertMatching`, collection captures and ESLint rules.

## Change the import

```ts
import { isMatching, match, P } from '@openwaggle/ts-match'
```

`match(value).with(...).with(...).exhaustive()`, `.otherwise(handler)`, `.when(predicate, handler)`, several patterns per `.with`, and `.returnType<T>()` work as in ts-pattern. So do bare literals, object patterns and exact tuple patterns.

## API that changes

| ts-pattern                                            | ts-match                                                                                                                  |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `.with(pattern, guard, handler)`                      | `.with(P.intersection(pattern, P.when(guard)), handler)`                                                                  |
| handler `(selections, value)`                         | one argument: the selections, or the value when nothing is selected                                                       |
| `.exhaustive(unexpectedValueHandler)`                 | `.exhaustive()`, then catch `NonExhaustiveMatchError`                                                                     |
| `.run()`                                              | end with `.exhaustive()` or `.otherwise(...)`                                                                             |
| `.narrow()`                                           | not needed: `.otherwise(...)` already receives the remaining type                                                         |
| `NonExhaustiveError`                                  | `NonExhaustiveMatchError`                                                                                                 |
| `P.infer<typeof pattern>`                             | `InferPattern<typeof pattern>`                                                                                            |
| `P.unknown`                                           | `P._` or `P.any`                                                                                                          |
| `P.not(pattern)`                                      | `P.exclude(pattern)`                                                                                                      |
| `P.nonNullable`                                       | `P.exclude(P.nullish)`                                                                                                    |
| `P.shape(pattern)`                                    | the plain pattern, wrapped in `P.optional`, `P.union` or `P.select` as needed                                             |
| `P.select(subpattern)`                                | `P.intersection(subpattern, P.select())` keeps the value as the payload; `P.select('name', subpattern)` passes `{ name }` |
| `P.string.optional()`, `.select()`, `.and()`, `.or()` | `P.optional(P.string)`, `P.select('name', P.string)`, `P.intersection(...)`, `P.union(...)`                               |
| `P.string.startsWith('a')`, `.regex(/a/)`             | `P.regex(/^a/)`, `P.regex(/a/)`                                                                                           |
| `P.string.minLength(2)` and other string checks       | `P.when((value: string) => value.length >= 2)`                                                                            |
| `P.number.int()`, `P.number.finite()`                 | `P.integer`, `P.finite`                                                                                                   |
| `P.number.between(1, 5)` and other comparisons        | `P.when((value: number) => value >= 1 && value <= 5)`                                                                     |
| `[P.string, ...P.array(P.number)]`                    | `P.tuple([P.string, P.rest(P.number)])`                                                                                   |
| `P.array(P.select())`                                 | `P.array(P.collect('items', P._))`                                                                                        |

`P._`, `P.any`, `P.string`, `P.number`, `P.boolean`, `P.bigint`, `P.symbol`, `P.nullish`, `P.union`, `P.intersection`, `P.optional`, `P.array`, `P.map`, `P.set`, `P.record`, `P.when`, `P.select`, `P.instanceOf` and `isMatching` keep their names. Read the [patterns reference](../reference/patterns.md) for the details that differ, such as `P.record` rejecting arrays and class instances.

## Guards move into the pattern

ts-pattern's three-argument `.with(pattern, guard, handler)` becomes one pattern:

```ts
type Score = { kind: 'score'; value: number } | { kind: 'skip' }
declare const score: Score

const grade = match(score)
  .with(
    P.intersection(
      { kind: 'score' },
      P.when((value: Score) => value.kind === 'score' && value.value >= 50),
    ),
    () => 'pass',
  )
  .with({ kind: 'score' }, () => 'fail')
  .with({ kind: 'skip' }, () => 'skipped')
  .exhaustive()
```

`.when(predicate, handler)` on the builder also works when the guard needs the whole value.

## Selections inside arrays become collections

ts-pattern lets `P.select()` sit inside `P.array(...)` and hands you an array. ts-match rejects a selection in a repeated container at compile time and asks for `P.collect(name, pattern)`, which also works in records, `Map` and `Set`:

```ts
type Team = { members: readonly { id: string }[] }
declare const team: Team

const memberIds = match(team)
  .with({ members: P.array({ id: P.collect('ids', P.string) }) }, ({ ids }) => ids)
  .exhaustive()
```

## Variadic tuples use `P.rest`

```ts
declare const row: readonly [string, ...number[]]

const rowTotal = match(row)
  .with(P.tuple([P.string, P.rest(P.number)]), ([, ...amounts]) => amounts.reduce((sum, amount) => sum + amount, 0))
  .exhaustive()
```

## Branches on one key become `matchBy`

A ts-pattern chain whose branches all test `{ type: '...' }` ports as is, but `matchBy` is the better fit: it reads the key once, completes tags, and narrows each handler.

```ts
type Shape = { type: 'circle'; radius: number } | { type: 'square'; side: number }
declare const shape: Shape

const area = matchBy(shape, 'type')
  .with('circle', (value) => Math.PI * value.radius ** 2)
  .with('square', (value) => value.side ** 2)
  .exhaustive()
```

The `prefer-match-by` ESLint rule finds these chains ([ESLint guide](eslint-rules.md#prefer-match-by)). Import `matchBy` next to `match`.

```ts
import { matchBy } from '@openwaggle/ts-match'
```

## What ts-match adds

- [`matchBy`](match-by.md) with dot and tuple paths, `.cases(...)` maps, grouped tags and `.partial(...)`.
- [`match.promise` and `matchBy.promise`](promises.md) with safe terminals that return `{ ok, value }` or `{ ok, error }`.
- [`match.handler` and `matchBy.handler`](match-by.md#compile-a-reusable-dispatcher), matchers compiled once for hot paths.
- [`assertMatching`](runtime-boundaries.md) and `PatternMismatchError`, which names the failing path.
- `P.collect`, `P.exact`, `P.literal`, `P.regex`, `P.date`, `P.error`, `P.nan`, `P.finite`, `P.integer`, `P.falsy`, `P.truthy`, `P.nonEmptyArray`, `P.nonEmptyRecord`, required-entry `P.map(...)` and `P.set(...)`, and Temporal helpers ([patterns reference](../reference/patterns.md)).
- Named `p*` exports for every `P` helper.
- `ts-match:` compiler diagnostics that name the mistake ([diagnostics reference](../reference/diagnostics.md)).
- [ESLint rules](eslint-rules.md).
