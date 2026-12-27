# Structural patterns

Use `match(value).with(pattern, handler)` when the branch depends on the shape of a value: nested objects, tuples, arrays, records, `Map` and `Set` contents, or several fields at once. This guide shows each kind of pattern once. The [patterns reference](../reference/patterns.md) lists every `P` helper with its exact rules.

```ts
import { match, P, pString } from '@openwaggle/ts-match'
```

Checked examples: [`examples/08-pattern-helpers.ts`](../../examples/08-pattern-helpers.ts) and [`examples/09-named-helper-imports.ts`](../../examples/09-named-helper-imports.ts).

## Literals

A plain literal is a pattern. Equality uses `Object.is`, so `NaN` matches `NaN` and `-0` does not match `0`.

```ts
declare const input: string | number | null

const literalLabel = match(input)
  .with('ready', () => 'ready')
  .with(0, () => 'zero')
  .with(null, () => 'null')
  .otherwise(() => 'other')
```

An object or array written in a pattern is structural. When reference identity matters, wrap the value in `P.literal(value)`:

```ts
const idKey = { field: 'id' }
const fields = new Map([[idKey, 'user-123']])

const fieldId = match(fields)
  .with(P.map([P.literal(idKey), P.string]), (value) => value.get(idKey))
  .otherwise(() => undefined)
```

## Objects

Object patterns are partial: keys the pattern does not name are ignored.

```ts
type Payload = { type: 'user'; profile: { name: string } } | { type: 'guest' }
declare const payload: Payload

const profileName = match(payload)
  .with({ type: 'user', profile: { name: P.select() } }, (name) => name)
  .otherwise(() => null)
```

- Pattern keys come from `Reflect.ownKeys(...)`, so symbol keys work.
- Values are read with normal property access: getters run and can throw, and inherited properties can match.
- A key whose pattern is not `P.optional(...)` must be present, so a pattern that cannot match `undefined` makes an optional property required in the handler (`{ geo: { lat: P.number } }` narrows `geo?: Geo` to `geo: Geo`).
- `P.exact(pattern)` rejects enumerable own keys the pattern does not name.
- For exhaustiveness, a literal on a wider field handles only that value: after `.with({ status: 'error', code: 404 }, ...)` on a `code: number` member, the member stays in the remaining union until a branch such as `.with({ status: 'error' }, ...)` covers every code.

## Tuples and arrays

A bare array is an exact tuple pattern, narrowing a variable-length array (`T[]` or `readonly T[]`) to a tuple of that length with each position narrowed by its pattern while keeping readonly-ness. `P.array(pattern)` matches arrays of any length whose items all match. `P.rest(pattern)` matches the remaining items and must be the last item of a tuple.

For exhaustiveness, a tuple pattern covers an array type only when the lengths agree and every position covers its whole element type. `['x']` does not cover `string[]`, and `[1, 'a']` does not cover `[number, string]`. A tuple with optional elements such as `[string, number?]` accepts patterns for each valid length and exhausts once every length is covered (under `exactOptionalPropertyTypes: true`, `[P.string]` plus `[P.string, P.number]`, or `[P.string, P.rest(P.number)]`; without `exactOptionalPropertyTypes`, a present optional slot can also hold `undefined`, so use `[P.string, P.optional(P.number)]` or `[P.string, P.rest(P.optional(P.number))]`); `[P.string, P.optional(P.number)]` matches length 2 only. A variable-length array is covered by `[]` followed by `[P.string, P.rest(P.string)]` (in that order), or by `P.array(P.string)`.

```ts
type Point = readonly [number, number] | readonly [number, number, number]
declare const point: Point

const dimensions = match(point)
  .with([P.number, P.number], ([x, y]) => `2D ${String(x)},${String(y)}`)
  .with([P.number, P.number, P.number], ([x, y, z]) => `3D ${String(x)},${String(y)},${String(z)}`)
  .exhaustive()

declare const packageScan: readonly [string, ...number[]]

const labelled = match(packageScan)
  .with(P.tuple([P.string, P.rest(P.number)]), ([label, ...sizes]) => ({ label, sizes }))
  .otherwise(() => ({ label: 'unlabeled', sizes: [] }))
```

Checked example: [`examples/08-pattern-helpers.ts`](../../examples/08-pattern-helpers.ts).

`P.tuple([...])` is the same as a bare array; use it where a bare array would be read as something else, such as a key or value inside `P.map(...)`.

## Select values

`P.select()` passes one captured value straight to the handler. Named selections build an object instead. `P.select(name, pattern)` captures and checks in one step.

```ts
type Person = { profile: { name: string; age: number } }
declare const person: Person

const nameAndAge = match(person)
  .with(
    { profile: { name: P.select('name', P.string), age: P.select('age', P.number) } },
    ({ name, age }) => `${name}:${String(age)}`,
  )
  .otherwise(() => null)
```

A pattern can hold one anonymous `P.select()` at most. `P.select(...)` is not allowed inside repeated containers (`P.array`, `P.nonEmptyArray`, `P.record`, `P.nonEmptyRecord`, `P.map`, `P.set`) or inside `P.exclude(...)`, because the capture would be ambiguous. Use `P.collect(...)` in repeated containers.

## Collect repeated values

`P.collect(name, pattern)` gathers every value it matches inside a repeated container into an array named `name`:

```ts
const collectedIds = match(['u1', 42, 'u2'])
  .with(P.array(P.union(P.collect('ids', P.string), P.collect('counts', P.number))), ({ ids, counts }) => ({
    ids,
    counts,
  }))
  .otherwise(() => ({ ids: [], counts: [] }))
// { ids: ['u1', 'u2'], counts: [42] }
```

- It is a matching capture, not a filter: the inner pattern must match every item. If items can have several shapes, say so with `P.union(...)` or another pattern that accepts each one.
- A matching empty container still provides an empty array.
- Collections mix with named selections. Two collections with the same name append to one array, and its element type is the union of both. A collection cannot share a name with a named selection, and cannot appear next to an anonymous `P.select()`.
- Order follows JavaScript iteration: array index, record key order, `Map` and `Set` insertion order.

```ts
const sync = { source: 'sync', users: [{ id: 'u1' }, {}, { id: undefined }] }

const syncedIds = match(sync)
  .with(
    {
      source: P.select('source', P.string),
      users: P.array({ id: P.optional(P.collect('ids', P.string)) }),
    },
    ({ source, ids }) => ({ source, ids }),
  )
  .otherwise(() => ({ source: 'unknown', ids: [] }))
// { source: 'sync', ids: ['u1', undefined, undefined] }
```

## `Map` and `Set`

`P.map(...)` and `P.set(...)` match real `Map` and `Set` instances only: not plain objects, entry arrays or look-alikes. Inputs typed `ReadonlyMap` or `ReadonlySet` keep their readonly types in handlers.

With one pattern per side, every entry or value must match:

```ts
const scoreTotal = match(
  new Map([
    ['a', 1],
    ['b', 2],
  ]),
)
  .with(P.map(P.string, P.number), (scores) => [...scores.values()].reduce((sum, score) => sum + score, 0))
  .otherwise(() => 0)

const roleCount = match(new Set(['admin', 'owner']))
  .with(P.set(P.string), (roles) => roles.size)
  .otherwise(() => 0)
```

With entry clauses (`P.map([key, value], ...)`) or several values (`P.set(a, b)`), each clause needs a distinct entry or value. Extra entries are allowed; wrap the pattern in `P.exact(...)` to reject them.

```ts
const metadata = new Map<unknown, unknown>([
  ['id', 'user-123'],
  ['count', 2],
  ['source', 'import'],
])

const metadataLabel = match(metadata)
  .with(P.map(['id', P.string], ['count', P.number]), () => 'has required metadata')
  .otherwise(() => 'missing metadata')

const exactRoles = match(new Set(['admin', 'owner']))
  .with(P.exact(P.set('admin', 'owner')), () => true)
  .otherwise(() => false)
```

Clauses run left to right, and each one takes the first unused entry or value that matches, in insertion order. One entry cannot satisfy two clauses. In required mode, `P.collect(...)` collects only from the entries its clause consumed.

A top-level array pair inside `P.map(...)` is an entry clause. Use `P.tuple(...)` for tuple keys or values:

```ts
const tupleMap = new Map([[['id', 1] as const, [true, false] as const]])

const matchedTupleMap = match(tupleMap)
  .with(P.map(P.tuple([P.string, P.number]), P.tuple([P.boolean, P.boolean])), () => true)
  .otherwise(() => false)
```

Checked example: [`examples/17-collection-helpers.ts`](../../examples/17-collection-helpers.ts).

## Combine patterns

- `P.union(a, b)` matches either pattern and keeps the selections of the branch that matched.
- `P.intersection(a, b)` requires both on the same value and keeps captures only when all match.
- `P.exclude(pattern)` matches what `pattern` rejects. It cannot contain selections or collections.
- `P.optional(pattern)` accepts an absent property, `undefined`, or `pattern`.

```ts
type Account = { role: 'admin' | 'member' | 'guest'; email?: string }
declare const account: Account

const access = match(account)
  .with({ role: P.union('admin', 'member'), email: P.string }, () => 'member with email')
  .with({ role: P.exclude('guest'), email: P.optional(P.nullish) }, () => 'member without email')
  .otherwise(() => 'guest')
```

## Predicates and classes

`P.when(predicate)` runs a function, and a type guard narrows. `P.instanceOf(Class)` checks `instanceof`.

```ts
declare const failure: unknown

const failureLabel = match(failure)
  .with(P.instanceOf(TypeError), (error) => `type: ${error.message}`)
  .with({ retries: P.when((retries: unknown) => typeof retries === 'number' && retries > 3) }, () => 'gave up')
  .otherwise(() => 'unknown')
```

## Built-in value checks

| Helper                           | Matches                                                                                             |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| `P.regex(regex)`                 | strings the regular expression accepts; it starts at `lastIndex = 0` and restores `lastIndex` after |
| `P.regexp`                       | `RegExp` objects                                                                                    |
| `P.date`                         | valid `Date` instances; `new Date('bad')` does not match, `P.instanceOf(Date)` does                 |
| `P.error`                        | `Error` instances and subclasses                                                                    |
| `P.nullish`                      | exactly `null` or `undefined`; an absent property needs `P.optional(...)`                           |
| `P.falsy`, `P.truthy`            | JavaScript truthiness, `NaN` included in falsy                                                      |
| `P.nan`, `P.finite`, `P.integer` | `Number.isNaN`, `Number.isFinite`, `Number.isInteger`                                               |

Checked example: [`examples/16-convenience-helpers.ts`](../../examples/16-convenience-helpers.ts).

## Temporal values

`P.temporal` matches any Temporal value object, and `P.temporalInstant`, `P.temporalPlainDate` and the other specific helpers match one class each. They check constructor identity (`value instanceof globalThis.Temporal.PlainDate`), so duck-typed objects and spoofed `Symbol.toStringTag` values do not match.

ts-match does not polyfill Temporal. When `globalThis.Temporal` is missing, every Temporal helper matches nothing and none of them throws. Install a polyfill on `globalThis` yourself if your runtime lacks Temporal.

The public types do not need TypeScript's `ESNext.Temporal` lib: they use the package's own value interfaces (`TemporalInstantValue` and the others in the [API reference](../reference/api.md#types)), so a project can import ts-match before its compiler target knows Temporal.

## Named helpers

Every `P` helper is also a named export: `pString` is `P.string`, `pUnion` is `P.union`. Pick whichever reads better in your codebase.

```ts
const isNamed = match({ name: 'Ada' })
  .with({ name: pString }, () => true)
  .otherwise(() => false)
```

The [patterns reference](../reference/patterns.md) pairs each `P` helper with its named export.
