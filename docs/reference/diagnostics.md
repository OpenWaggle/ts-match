# Diagnostics reference

ts-match cannot replace TypeScript's own errors, but it shapes invalid usage so the error contains a readable `ts-match:` line. Read that line first: it names the rule you broke and usually the fix. The fixtures in [`diagnostics/`](../../diagnostics/) pin these messages, and `bun run test:diagnostics` checks them.

Never silence a `ts-match:` error with a cast, `any` or a rewrite to `switch`; fix what it describes.

## Every message

### Exhaustiveness

| Message                                                                                                                                                    | Fix                                                     |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `ts-match: match is not exhaustive. Add handlers for the remaining case(s), or use .otherwise(...) when a fallback is intentional.`                        | add the missing branches, or end with `.otherwise(...)` |
| `ts-match: matchBy is not exhaustive for the selected path. Add handlers for the remaining tag(s), or use .otherwise(...) when a fallback is intentional.` | add the missing tags, or end with `.otherwise(...)`     |
| `ts-match: cases are not exhaustive. Add handlers for the missing tag(s), or use .partial(...).otherwise(...).`                                            | add the missing entries, or switch to `.partial(...)`   |
| `ts-match: exhaustive cases require a finite literal tag union. Use .partial(...).otherwise(...) or .with(...).otherwise(...) for broad tags.`             | the tag type is broad, such as `string`; add a fallback |

### Impossible and duplicate cases

| Message                                                                                                                                                          | Fix                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| `ts-match: this pattern cannot match the current input type. Remove the impossible .with(...) case, fix the pattern, or narrow/widen the input before matching.` | fix the literal, or remove the branch |
| `ts-match: this matchBy tag cannot occur at the selected path. Remove the impossible tag or fix the matchBy path.`                                               | fix the tag or the path               |
| `ts-match: this matchBy tag is already handled by an earlier branch. Remove the duplicate tag.`                                                                  | remove the duplicate                  |
| `ts-match: grouped case contains tag(s) that cannot occur at this matchBy path. Remove the impossible tag(s) or fix the path.`                                   | remove the tag from the group         |

### `matchBy` paths and tags

| Message                                                                                                                                                     | Fix                                                           |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `ts-match: invalid matchBy path. Use an existing direct key, valid dot path, or tuple path. Use tuple paths for symbol keys or keys that contain dots.`     | fix the path; use a tuple path for symbols and keys with dots |
| `ts-match: matchBy path resolves to a value that cannot be used as a tag. Use a path whose value is a string, number, symbol, boolean, null, or undefined.` | point the path at a discriminant                              |
| `ts-match: matchBy tags must be JavaScript discriminants. Use string, number, symbol, boolean, null, or undefined tags.`                                    | use a discriminant tag                                        |

### Object-map cases

| Message                                                                                                                                                                       | Fix                                                 |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| `ts-match: object-map cases are missing required key(s). Add handlers for the missing keys or use .partial(...).otherwise(...).`                                              | add the keys, or use `.partial(...)`                |
| `ts-match: object-map case contains an extra key that is not a possible tag. Remove the key, fix the matchBy path, or use tuple-entry cases when object keys are not enough.` | remove the key                                      |
| `ts-match: object-map cases require a finite literal tag union. Use .with(...).exhaustive(), .partial(...).otherwise(...), or tuple-entry cases for broad tags.`              | use another form                                    |
| `ts-match: object-map cases cannot represent null or undefined tags. Use tuple-entry cases or grouped callback cases instead.`                                                | use entries or `(group) => [...]`                   |
| `ts-match: object-map case keys collide after JavaScript key normalization. Use tuple-entry cases or grouped callback cases instead.`                                         | use entries or `(group) => [...]` for `1` and `'1'` |

### Pattern helper placement

| Message                                                                                                                                             | Fix                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `ts-match: invalid P.select(...) usage. ...`                                                                                                        | one anonymous select at most, no mixing with named selects, none in repeated or negative containers                      |
| `ts-match: repeated container patterns cannot contain P.select(...). Move the selection outside the repeated pattern or match a single item first.` | move it out, or use `P.collect(...)`                                                                                     |
| `ts-match: record key patterns cannot contain P.select(...). ...`, `ts-match: record value patterns cannot contain P.select(...). ...`              | use `P.collect(...)`                                                                                                     |
| `ts-match: Map key/value patterns cannot contain P.select(...). ...`, `ts-match: Set value patterns cannot contain P.select(...). ...`              | use `P.collect(...)`                                                                                                     |
| `ts-match: invalid P.collect(...) usage. ...`                                                                                                       | only inside repeated containers, not in `P.exclude`, not next to an anonymous select, no name reused from a named select |
| `ts-match: P.exclude(pattern) cannot contain P.select(...). ...`, `ts-match: P.exclude(pattern) cannot contain P.collect(...). ...`                 | move the capture outside `P.exclude(...)`                                                                                |
| `ts-match: invalid P.rest(...) usage. P.rest(...) can only appear as the final item of a tuple pattern; ...`                                        | move it to the end of the tuple                                                                                          |
| `ts-match: P.map(...) expects either P.map(keyPattern, valuePattern) or P.map([keyPattern, valuePattern], ...).`                                    | use one of the two forms                                                                                                 |
| `ts-match: P.map(keyPattern, valuePattern) cannot use top-level array patterns. ...`                                                                | wrap tuple keys or values in `P.tuple([...])`                                                                            |
| `ts-match: record key pattern cannot match JavaScript property keys. Use a string, number, or symbol-compatible key pattern.`                       | use a key pattern that accepts property keys                                                                             |

### Return types

| Message                                                                                                                                                           | Fix                                         |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- |
| `ts-match: returnType<T>() is incompatible with earlier branch return types. Call .returnType<T>() before adding branches or widen T to include earlier outputs.` | move `.returnType<T>()` first, or widen `T` |

## Examples

Each block below compiles: the `@ts-expect-error` comment sits above the statement TypeScript rejects.

```ts
import { isMatching, match, matchBy, P } from '@openwaggle/ts-match'

type DocEvent =
  | { type: 'open'; payload: { id: string } }
  | { type: 'close'; payload: { id: string } }
  | { type: 'idle' }

declare const docEvent: DocEvent
```

### Missing exhaustive cases

```ts
// @ts-expect-error ts-match: matchBy is not exhaustive for the selected path.
const openId = matchBy(docEvent, 'type')
  .with('open', (event) => event.payload.id)
  .exhaustive()
```

Add the missing `.with(...)` branches, or use `.otherwise(...)` when a fallback is part of the design.

### Invalid paths

```ts
// @ts-expect-error ts-match: invalid matchBy path.
const badDotPath = matchBy(docEvent, 'payload.missing')
```

Use dot paths for nested string keys and tuple paths for symbols or literal keys that contain `.`.

### Impossible cases

```ts
const impossiblePattern = match(docEvent)
  // @ts-expect-error ts-match: this pattern cannot match the current input type.
  .with({ type: 'missing' }, () => 'bad')
  .otherwise(() => 'ok')

const impossibleTag = matchBy(docEvent, 'type')
  // @ts-expect-error ts-match: this matchBy tag cannot occur at the selected path.
  .with('missing', () => 'bad')
  .otherwise(() => 'ok')
```

Fix the literal or tag, remove the branch, or change the input type before matching.

### Invalid pattern helper placement

```ts
// @ts-expect-error ts-match: invalid P.select(...) usage.
const selectInArray = isMatching(P.array(P.select('item')))

// @ts-expect-error ts-match: invalid P.rest(...) usage.
const restFirst = isMatching(P.tuple([P.rest(P.string), P.number]))
```

Move selections out of repeated and negative contexts, use `P.collect(name, pattern)` in repeated containers, and keep `P.rest(...)` last. `isMatching(...)` and `assertMatching(...)` check pattern structure too, so these errors appear before the code runs.

### Object-map case mistakes

```ts
// @ts-expect-error ts-match: object-map cases are missing required key(s).
const missingKeys = matchBy(docEvent, 'type').cases({ open: (event) => event.payload.id })
```

Extra keys, broad tags, `null` or `undefined` tags, and colliding keys have their own messages. When object keys cannot hold the tags, use callback grouped cases:

```ts
type Loaded = { kind: 'ready'; data: string } | { kind: null }
declare const loaded: Loaded

const loadedLabel = matchBy(loaded, 'kind').cases((group) => [
  group('ready', (state) => state.data),
  group(null, () => 'empty'),
])
```

### Grouped-case inference

Prefer callback grouped cases when handlers need inferred variants. The variadic form suggests tags while you type; the array form works without `as const` when the tags are known statically:

```ts
const groupedVariadic = matchBy(docEvent, 'type').cases((group) => [
  group('open', 'close', (event) => event.payload.id),
  group('idle', () => 'idle'),
])

const groupedArray = matchBy(docEvent, 'type').cases((group) => [
  group(['open', 'close'], (event) => event.payload.id),
  group('idle', () => 'idle'),
])
```

Inline entry arrays narrow handlers without `as const`. A dynamic runtime array works at runtime but cannot prove every tag is covered. The exported `group(...)` is created before `.cases(...)` or `.partial(...)` has context, so complex prebuilt arrays can need handler annotations; reach for the callback `group` first, and never add unsafe casts.

### Readonly input

Readonly tuples and objects work as input; the type tests and examples cover them. Inline matcher arrays keep literal tags without `as const`.
