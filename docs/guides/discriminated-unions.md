# Discriminated unions

Use `matchBy(value, path)` when one key decides the branch: reducers, event routers, API results. It reads the key, matches its tag, and passes each handler the whole value narrowed to that tag. The [`matchBy` guide](match-by.md) covers every option this page only touches.

## Handle every variant

Name the key once, add a `.with(tag, handler)` per tag, and end with `.exhaustive()`:

```ts
import { matchBy } from '@openwaggle/ts-match'

type State =
  | { status: 'idle'; rows: readonly string[] }
  | { status: 'loading'; rows: readonly string[] }
  | { status: 'ready'; rows: readonly string[] }
  | { status: 'failed'; message: string }

type Action =
  | { type: 'start-loading' }
  | { type: 'load-success'; rows: readonly string[] }
  | { type: 'load-failure'; message: string }
  | { type: 'clear' }

function reduce(state: State, action: Action) {
  const rows = 'rows' in state ? state.rows : []

  return matchBy(action, 'type')
    .with('start-loading', () => ({ status: 'loading', rows }))
    .with('load-success', (action) => ({ status: 'ready', rows: action.rows }))
    .with('load-failure', (action) => ({ status: 'failed', message: action.message }))
    .with('clear', () => ({ status: 'idle', rows: [] }))
    .exhaustive()
}

const next = reduce({ status: 'idle', rows: [] }, { type: 'load-success', rows: ['Ada', 'Grace'] })
```

Checked example: [`examples/02-exhaustive-discriminated-union.ts`](../../examples/02-exhaustive-discriminated-union.ts).

Each handler sees only its variant: `action.rows` exists in the `load-success` handler and nowhere else. TypeScript also autocompletes the path (`'type'`) and the tags.

## Why not `switch` or `match`

A `switch` can be exhaustive too, but you write the proof yourself: a `default` branch that assigns the value to a `never` variable. Forget it and a new variant compiles without a handler. `matchBy(...).exhaustive()` makes the check part of the call.

`match(action).with({ type: 'clear' }, ...)` also works, but it runs a structural pattern per branch. `matchBy` reads the key once and looks the tag up, and the `prefer-match-by` ESLint rule suggests it when every branch of a `match` tests the same key ([ESLint guide](eslint-rules.md#prefer-match-by)).

## Share a handler between tags

List several tags before the handler:

```ts
type ConnectionEvent = { type: 'start'; id: string } | { type: 'resume'; id: string } | { type: 'stop'; reason: string }

function connectionLabel(event: ConnectionEvent) {
  return matchBy(event, 'type')
    .with('start', 'resume', (value) => `active:${value.id}`)
    .with('stop', (value) => `stopped:${value.reason}`)
    .exhaustive()
}
```

When many tags share handlers, `.cases((group) => [...])` reads better ([`matchBy` guide](match-by.md#group-tags-in-a-callback)).

## Check each branch's return type

Chain `.returnType<T>()` right after `matchBy(...)` so a wrong field fails at the handler that returns it:

```ts
type Screen = { screen: 'list' } | { screen: 'detail'; id: string }
type NavEvent = { type: 'back' } | { type: 'open'; id: string }
declare const navEvent: NavEvent

const screen = matchBy(navEvent, 'type')
  .returnType<Screen>()
  .with('back', () => ({ screen: 'list' }))
  .with('open', (value) => ({ screen: 'detail', id: value.id }))
  .exhaustive()
```

## Tags that are unions themselves

A member whose tag is a union, such as `status: 'live' | 'loading'`, can have its tags handled in separate branches. Each branch narrows the member to the tags it has left, so the member drops out once every tag is handled:

```ts
type StreamState = { status: 'ready' } | { status: 'live' | 'loading'; message?: string }

function stateLabel(state: StreamState) {
  return matchBy(state, 'status')
    .with('ready', () => 'ready')
    .with('loading', () => 'loading')
    .with('live', (value) => `live:${value.message ?? ''}`)
    .exhaustive()
}
```

Handling a tag that an earlier branch already handled is a compile error: `ts-match: this matchBy tag is already handled by an earlier branch`.

## Leave some tags to a fallback

When only a few tags matter, end with `.otherwise(handler)`. It receives the variants no branch handled:

```ts
type CheckoutAction =
  | { type: 'addItem'; sku: string }
  | { type: 'checkout'; cartId: string; total: number }
  | { type: 'noop' }
declare const checkoutAction: CheckoutAction

const nextScreen = matchBy(checkoutAction, 'type')
  .with('checkout', (value) => ({ screen: 'payment', cartId: value.cartId }))
  .otherwise(() => ({ screen: 'cart' }))
```

`.partial({...}).otherwise(...)` is the object-map form of the same idea ([`matchBy` guide](match-by.md#handle-some-tags-with-partial)).

## When the key is nested

Pass a dot path or a tuple path instead of a key:

```ts
type UiEvent = { meta: { type: 'click'; x: number } } | { meta: { type: 'submit'; form: string } }
declare const uiEvent: UiEvent

const eventKind = matchBy(uiEvent, 'meta.type')
  .with('click', (value) => `click at ${String(value.meta.x)}`)
  .with('submit', (value) => `submit ${value.meta.form}`)
  .exhaustive()
```

Symbol keys and keys that contain a dot need a tuple path ([`matchBy` guide](match-by.md#choose-a-path)).

## What happens at runtime

TypeScript proves exhaustiveness at compile time, but data from JavaScript callers or a wrong cast can still carry a tag no branch handles. Then `.exhaustive()` and `.cases(...)` throw `NonExhaustiveMatchError` with `matcher`, `path`, `tag` and `valuePreview` set. If a path segment is missing at runtime, the tag is `undefined` ([`matchBy` guide](match-by.md#runtime-behavior)).

## Next

- [`matchBy` guide](match-by.md): case maps, grouped cases, partial handling and compiled handlers.
- [Diagnostics reference](../reference/diagnostics.md): the `ts-match:` errors a mistake produces.
