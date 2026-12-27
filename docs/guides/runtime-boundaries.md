# Runtime boundaries

Request bodies, form data, webhook events, storage reads and test fixtures arrive untyped. `isMatching` checks such a value against a pattern and returns a type guard; `assertMatching` throws `PatternMismatchError` when it does not match and narrows the value when it does. Both take the same patterns as `match` ([structural patterns guide](structural-patterns.md)).

```ts
import { assertMatching, isMatching, NonExhaustiveMatchError, P, PatternMismatchError } from '@openwaggle/ts-match'
import { preview } from '@openwaggle/ts-match/errors'
```

## Check without throwing: `isMatching`

`isMatching` has two forms. With a pattern and a value it checks now. With only a pattern it returns a reusable type guard, which suits `.filter(...)`:

```ts
declare const values: readonly unknown[]
declare const candidate: unknown

const isUser = isMatching({ type: 'user', id: P.string })
const users = values.filter(isUser)

const candidateId = isMatching({ type: 'user', id: P.string }, candidate) ? candidate.id : undefined
```

Checked example: [`examples/10-is-matching.ts`](../../examples/10-is-matching.ts).

Build the guard once, outside loops and hot functions, and reuse it.

## Throw on mismatch: `assertMatching`

`assertMatching(pattern, value)` returns nothing when the value matches and narrows it from that line on:

```ts
declare const requestBody: unknown

assertMatching({ type: 'user', id: P.string, role: P.union('admin', 'member') }, requestBody)

const userId: string = requestBody.id
```

Checked example: [`examples/11-assert-matching.ts`](../../examples/11-assert-matching.ts).

Use `isMatching` when a mismatch is an expected branch and `assertMatching` when it is an error.

## Reject unexpected keys

Object patterns ignore keys they do not name. Wrap the pattern in `P.exact(...)` when extra keys mean bad input:

```ts
const isTelemetry = isMatching(P.exact({ name: P.string, durationMs: P.number }))

const accepted = isTelemetry({ name: 'render', durationMs: 12 })
const rejected = isTelemetry({ name: 'render', durationMs: 12, userId: 'u1' })
```

`P.exact` is deep for object patterns and rejects extra required `Map` and `Set` entries. It does not handle cyclic graphs.

## Read a `PatternMismatchError`

`assertMatching` throws `PatternMismatchError`. Its message names the deepest failing path and the reason when it can, for example `at $.user.age: expected P.number, received "42"`.

```ts
declare const webhookBody: unknown

function readWebhook() {
  try {
    assertMatching({ type: 'user', id: P.string, role: P.union('admin', 'member') }, webhookBody)
    return { ok: true, id: webhookBody.id }
  } catch (error) {
    if (error instanceof PatternMismatchError) return { ok: false, path: error.mismatchPath, reason: error.reason }
    throw error
  }
}
```

| Property         | Type                  | Content                                                                                                                            |
| ---------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `name`           | `string`              | `'PatternMismatchError'`                                                                                                           |
| `message`        | `string`              | the failing path and reason when known, then the value and pattern previews                                                        |
| `mismatchPath`   | `string \| undefined` | the path of the deepest failure, such as `$.user.age`                                                                              |
| `reason`         | `string \| undefined` | why that path failed                                                                                                               |
| `valuePreview`   | `string`              | the value, with `Map`, `Set`, `Date`, Invalid Date, `RegExp`, `Error`, `NaN`, `Infinity`, `-0`, `undefined` and cycles written out |
| `patternPreview` | `string`              | the pattern, with `P.*` helpers written as `P.*` syntax                                                                            |
| `value`          | `unknown`             | the value itself; not enumerable                                                                                                   |
| `pattern`        | `unknown`             | the pattern itself; not enumerable                                                                                                 |

Checked example: [`examples/12-error-handling.ts`](../../examples/12-error-handling.ts).

## `NonExhaustiveMatchError`

`.exhaustive()` and the exhaustive `matchBy(...).cases(...)` throw `NonExhaustiveMatchError` when runtime data reaches a case no branch handles. TypeScript prevents this for typed data, but JavaScript callers and wrongly typed data can still get there.

| Property       | Type                                                                    | Content                                       |
| -------------- | ----------------------------------------------------------------------- | --------------------------------------------- |
| `name`         | `string`                                                                | `'NonExhaustiveMatchError'`                   |
| `message`      | `string`                                                                | the matcher, path and tag, or a value preview |
| `valuePreview` | `string`                                                                | the unhandled value                           |
| `matcher`      | `'match' \| 'matchBy' \| 'isMatching' \| 'assertMatching' \| undefined` | which API threw                               |
| `key`          | `PropertyKey \| undefined`                                              | the key read, when there is one               |
| `path`         | `string \| undefined`                                                   | the `matchBy` path                            |
| `tag`          | `unknown`                                                               | the tag read at that path                     |
| `value`        | `unknown`                                                               | the value itself; not enumerable              |

You can construct one yourself, for example in a test double:

```ts
const missingAccountState = new NonExhaustiveMatchError(
  { type: 'archived', id: 'acct-1' },
  { matcher: 'matchBy', path: 'type', tag: 'archived' },
)
```

## Errors across ESM and CommonJS

When one process loads the package through both ESM `import` and CommonJS `require(...)`, `instanceof` still recognises both error classes from either copy.

## Format values yourself

The `@openwaggle/ts-match/errors` subpath also exports `preview(value)`, which formats runtime values and `P.*` patterns (`PatternMismatchError` uses it; `NonExhaustiveMatchError` formats runtime values without the `P.*` pattern printer so `match` and `matchBy` bundles stay smaller), and the `MatchErrorMetadata` and `PatternMismatchMetadata` interfaces. They are low-level; application code normally needs only the error classes.

```ts
const retryPreview = preview({ error: new Error('payment failed'), retryable: true })
```
