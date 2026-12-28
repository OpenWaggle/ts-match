# Promises

`matchAsync(valueOrPromise)` and `matchByAsync(valueOrPromise, path)` match a value that may still be a promise. They await the input, run the same branches as `match` and `matchBy`, and return a promise. Use them only when the input itself is promise-backed: an `async` handler alone does not need them.

```ts
import { match, matchAsync, matchByAsync, P } from '@openwaggle/ts-match'
```

## Match a promised value

Pass the promise directly. Handlers receive the resolved value, `Awaited<TInput>`, never the promise:

```ts
type ProfileResponse =
  | { ok: true; profile: { id: string; name: string } }
  | { ok: false; status: number; message: string }

declare function fetchProfile(id: string): Promise<ProfileResponse>

const profileName = await matchAsync(fetchProfile('user-1'))
  .with({ ok: true, profile: { name: P.select('name', P.string) } }, ({ name }) => name)
  .with({ ok: false }, ({ status, message }) => `Request failed (${String(status)}): ${message}`)
  .exhaustive()
```

Checked example: [`examples/03-match-promise.ts`](../../examples/03-match-promise.ts).

- The input can be a value, a promise, a thenable or any `PromiseLike`.
- A handler can return a value or a promise; the terminal awaits it.
- `.exhaustive()` and `.otherwise(...)` return `Promise<...>`.
- A rejected input, a throwing handler or predicate, and an invalid pattern all reject the terminal's promise.
- `.otherwise(...)` is a pattern fallback. It does not catch a rejected input.

`match(promise)` matches the `Promise` object itself. Use it only if that is what you mean; pass promises to `matchAsync(promise)` instead.

## Dispatch on a promised discriminant

`matchByAsync(valueOrPromise, path)` awaits the input and then dispatches like `matchBy(value, path)`. Every case shape works: `.with`, `.when`, `.cases(...)`, `.partial(...)` and grouped cases.

```ts
type Order =
  | { state: 'pending'; id: string; total: number }
  | { state: 'paid'; id: string; total: number; receiptUrl: string }
  | { state: 'shipped'; id: string; trackingNumber: string }
  | { state: 'cancelled'; id: string; reason: string }

declare function fetchOrder(id: string): Promise<Order>

const orderView = await matchByAsync(fetchOrder('order-1'), 'state')
  .with('pending', (order) => ({ screen: 'checkout', orderId: order.id, total: order.total }))
  .with('paid', (order) => ({ screen: 'receipt', orderId: order.id, receiptUrl: order.receiptUrl }))
  .with('shipped', (order) => ({ screen: 'tracking', orderId: order.id, trackingNumber: order.trackingNumber }))
  .with('cancelled', (order) => {
    throw new Error(`Order was cancelled: ${order.reason}`)
  })
  .exhaustive()
```

Checked example: [`examples/06-match-by-promise.ts`](../../examples/06-match-by-promise.ts).

Path, tag, object-map, partial-map and grouped-case inference all use the resolved type, so a `Promise<Order>` or `Order | PromiseLike<Order>` input gets the same completion as `matchBy(order, 'state')`. The normal terminals reject on a rejected input, a path read that throws, a handler or fallback that throws or rejects, and an unhandled tag.

## Get failures as values

Promise builders also have safe terminals. They resolve to `{ ok: true, value } | { ok: false, error }` and never reject: a rejected input, a pattern, predicate, handler or fallback failure, and an unhandled value all become `{ ok: false, error }`.

- `.safeExhaustive()` keeps the compile-time exhaustiveness check of `.exhaustive()`.
- `.safeOtherwise(handler)` needs a fallback handler.

```ts
const profileResult = await matchAsync(fetchProfile('user-1'))
  .with({ ok: true }, ({ profile }) => profile.name)
  .with({ ok: false }, ({ message }) => message)
  .safeExhaustive()

const profileMessage = profileResult.ok ? profileResult.value : `failed: ${String(profileResult.error)}`

const orderScreen = await matchByAsync(fetchOrder('order-1'), 'state')
  .with('cancelled', (order) => ({ screen: 'cancelled', reason: order.reason }))
  .safeOtherwise((order) => ({ screen: 'order', orderId: order.id }))
```

The result type is exported as `MatchPromiseResult<T>`.

## When not to use `matchAsync` / `matchByAsync`

If you already have the value, match it synchronously and let the handler be `async`:

```ts
declare const resolvedResponse: ProfileResponse
declare function saveName(name: string): Promise<void>

const saved = await match(resolvedResponse)
  .with({ ok: true }, async ({ profile }) => saveName(profile.name))
  .with({ ok: false }, async () => undefined)
  .exhaustive()
```

In a loop, await the input first and reuse a hoisted `matcherBy<T>()(path)` instead of building `matchByAsync(...).cases({...})` per item. The `no-inline-cases-in-loop` ESLint rule reports that case ([ESLint guide](eslint-rules.md#no-inline-cases-in-loop)).
