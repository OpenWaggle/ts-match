# Getting started

This guide installs `@openwaggle/ts-match`, writes a first `match`, and explains the terms the other guides use. Every option it mentions is listed in the [API reference](../reference/api.md).

## Install

The package needs Node 20 or later and TypeScript 6.0.2 or later. On TypeScript 5.x, handler return literals widen to `string`. Install it with your package manager:

```bash
npm install @openwaggle/ts-match
pnpm add @openwaggle/ts-match
yarn add @openwaggle/ts-match
bun add @openwaggle/ts-match
```

The root entry point covers normal use. There is no default export.

```ts
import { assertMatching, group, isMatching, match, matchBy, P } from '@openwaggle/ts-match'
```

Each part also has its own subpath. The [entry points table](../reference/api.md#entry-points) lists what each one exports.

```ts
import { match as matchFromSubpath } from '@openwaggle/ts-match/match'
import { matchBy as matchByFromSubpath } from '@openwaggle/ts-match/match-by'
import { pString } from '@openwaggle/ts-match/patterns'
import { NonExhaustiveMatchError } from '@openwaggle/ts-match/errors'
```

ESM is the primary format. CommonJS `require(...)` and TypeScript scripts in a package without a `type` field load a compatibility build through the same export map.

## Terms

- **Value.** The input you pass to `match(value)` or `matchBy(value, path)`.
- **Pattern.** A literal, an object or tuple pattern, or a `P` helper that decides whether a branch matches.
- **Handler.** The function called for the first branch that matches. TypeScript narrows its parameter to what the pattern matched.
- **Terminal.** The call that ends a chain and returns the result: `.exhaustive()`, `.otherwise(handler)`, `.cases(...)` on `matchBy`, and the safe terminals on promise builders. A chain without one does nothing.
- **Exhaustiveness.** `.exhaustive()` compiles only when no variant of the input is left unhandled. If unexpected data reaches it at runtime, it throws `NonExhaustiveMatchError`.
- **Fallback.** `.otherwise(handler)` takes whatever is left instead of requiring exhaustiveness.
- **Sync and promise.** `match(...)` and `matchBy(...)` are synchronous. `match.promise(...)` and `matchBy.promise(...)` await the input first and return a promise ([promises guide](promises.md)).
- **`P` and `p*` helpers.** `P.string` and `pString` are the same helper, once in the namespace and once as a named import.

## Match a value

`match(value)` checks its branches in order and runs the first one that matches. Each `.with(pattern, handler)` adds a branch. Here `view` is a query parameter that may be missing:

```ts
declare const view: string | null

const layout = match(view)
  .with('grid', () => ({ columns: 3 }))
  .with('list', () => ({ columns: 1 }))
  .with(P.null, () => ({ columns: 2 }))
  .otherwise(() => ({ columns: 2 }))
```

Checked example: [`examples/01-basic-match.ts`](../../examples/01-basic-match.ts).

Several patterns can share one handler. List them before the handler:

```ts
type Status = 'idle' | 'loading' | 'success'
declare const status: Status

const phase = match(status)
  .with('idle', 'loading', () => 'pending')
  .with('success', () => 'done')
  .exhaustive()
```

## Close the match

End with `.exhaustive()` when the input is a closed union. It returns the union of every handler's return type, and TypeScript rejects the call while a variant is left:

```ts
type Response = { ok: true; body: string } | { ok: false; message: string }
declare const response: Response

const text = match(response)
  .with({ ok: true }, (value) => value.body)
  .with({ ok: false }, (value) => value.message)
  .exhaustive()
```

End with `.otherwise(handler)` when the input is open-ended or a fallback is the plan. The handler receives the type that is left after the earlier branches.

The [diagnostics reference](../reference/diagnostics.md#missing-exhaustive-cases) shows the error a missing case produces.

## Add a condition

`.when(predicate, handler)` branches on a runtime condition. A type guard narrows the handler parameter and removes the guarded type from what is left.

```ts
function discountLabel(percent: number) {
  return match(percent)
    .when(
      (value) => value > 0,
      (value) => `${String(value)}% off`,
    )
    .otherwise(() => 'No discount')
}
```

`P.when(predicate)` is the pattern form of the same check and can sit inside object and tuple patterns ([structural patterns guide](structural-patterns.md#predicates-and-classes)).

## Check every branch's return type

`.returnType<T>()` fixes the output type for every later handler and for the terminal. A handler that returns the wrong shape fails at that handler, not at the function's `return` statement:

```ts
type AppState = { status: 'ready'; rows: readonly string[] } | { status: 'error'; message: string }
type AppEvent = { type: 'loaded'; rows: readonly string[] } | { type: 'failed'; message: string }
declare const appEvent: AppEvent

const nextState = match(appEvent)
  .returnType<AppState>()
  .with({ type: 'loaded' }, ({ rows }) => ({ status: 'ready', rows }))
  .with({ type: 'failed' }, ({ message }) => ({ status: 'error', message }))
  .exhaustive()
```

`.returnType<T>()` also works on `match.promise(...)`, `match.handler<T>()`, `matchBy(...)`, `matchBy.promise(...)` and `matchBy.handler<T>()(path)`.

## Reuse a matcher

`match.handler<TValue>()` builds a `(value: TValue) => Output` function once. Pass it to `.map(...)`, an event listener, or a hot loop: it keeps contextual handler inference and allocates no builder per call.

```ts
type Item = { type: 'text'; body: string } | { type: 'count'; value: number }
declare const items: readonly Item[]

const summarize = match
  .handler<Item>()
  .returnType<string>()
  .with({ type: 'text', body: P.select() }, (body) => body.trim())
  .with({ type: 'count' }, ({ value }) => `#${String(value)}`)
  .exhaustive()

const labels = items.map(summarize)
```

`matchBy.handler<TValue>()(path)` is the discriminant version ([`matchBy` guide](match-by.md#compile-a-reusable-dispatcher)).

## What TypeScript infers

- Handler parameters are narrowed. A `{ ok: true }` branch sees only the `ok: true` member.
- Return types are inferred. A match returns the union of its handlers' return values; promise terminals wrap it in a promise.
- Selections change the handler payload. Without `P.select`, a handler receives the matched value. With one anonymous `P.select()`, it receives the selected value. With named selections, it receives an object of them ([structural patterns guide](structural-patterns.md#select-values)).

## Return UI from a branch

A branch returns whatever its handler returns, JSX included. ts-match does not depend on a framework; React is only the example here.

```tsx
import { match, P } from '@openwaggle/ts-match'

type ProductContent = { type: 'text'; body: string } | { type: 'image'; src: string; alt: string }

type ProductResult =
  | { status: 'loading' }
  | { status: 'success'; product: { title: string; content: ProductContent } }
  | { status: 'error'; error: Error }

function ProductPreview({ result }: { result: ProductResult }) {
  return match(result)
    .with({ status: 'loading' }, () => <p>Loading product…</p>)
    .with({ status: 'error' }, ({ error }) => <p role="alert">{error.message}</p>)
    .with({ status: 'success', product: { content: { type: 'text' } } }, ({ product }) => (
      <article>
        <h2>{product.title}</h2>
        <p>{product.content.body}</p>
      </article>
    ))
    .with(
      { status: 'success', product: { content: { type: 'image', src: P.select('src'), alt: P.select('alt') } } },
      ({ src, alt }) => <img src={src} alt={alt} />,
    )
    .exhaustive()
}
```

## Next

- [Discriminated unions](discriminated-unions.md): the most common case, one key decides the branch.
- [Structural patterns](structural-patterns.md): objects, tuples, collections and selections.
- [Runtime boundaries](runtime-boundaries.md): validate data you did not type yourself.
- [Examples](../reference/examples.md): files that compile and run in CI.
