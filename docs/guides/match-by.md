# `matchBy`

`matchBy(value, path)` dispatches on one discriminant: it reads the tag at `path`, finds the branch for that tag, and passes the handler the whole value narrowed to it. Start with the [discriminated unions guide](discriminated-unions.md) if you have not used it yet. This page covers paths, the `.cases(...)` forms, grouped tags, partial handling and compiled handlers. Signatures are in the [API reference](../reference/api.md#openwagglets-matchmatch-by).

The examples share these types:

```ts
import { group, matchBy } from '@openwaggle/ts-match'

type CartAction =
  | { type: 'addItem'; sku: string; quantity: number }
  | { type: 'applyCoupon'; code: string; percentOff: number }
  | { type: 'clearCart'; reason: 'user' | 'timeout' }

type SessionEvent =
  | { type: 'start'; at: number }
  | { type: 'resume'; at: number }
  | { type: 'stop'; reason: string }
  | { type: 'error'; message: string }

declare const cartAction: CartAction
declare const sessionEvent: SessionEvent
declare const cartActions: readonly CartAction[]
```

## Choose a path

A direct key is the common case:

```ts
function planCartOperation(action: CartAction) {
  return matchBy(action, 'type')
    .with('addItem', (value) => ({ type: 'lineItemAdded', sku: value.sku, quantity: value.quantity }))
    .with('applyCoupon', (value) => ({
      type: 'discountApplied',
      code: value.code,
      multiplier: 1 - value.percentOff / 100,
    }))
    .with('clearCart', (value) => ({ type: 'cartCleared', reason: value.reason }))
    .exhaustive()
}
```

Checked example: [`examples/04-match-by-direct-key.ts`](../../examples/04-match-by-direct-key.ts).

A dot path reads nested string keys. A tuple path names each segment, so it also takes symbols and keys that contain a dot:

```ts
const EVENT_KIND = Symbol('event-kind')

type UiEvent = { meta: { type: 'click'; x: number; y: number } } | { meta: { type: 'submit'; form: string } }

type SourceEvent = { meta: { [EVENT_KIND]: 'user'; name: string } } | { meta: { [EVENT_KIND]: 'system'; code: number } }

function routeEvent(event: UiEvent) {
  return matchBy(event, 'meta.type')
    .with('click', (value) => ({ kind: 'pointer', x: value.meta.x, y: value.meta.y }))
    .with('submit', (value) => ({ kind: 'form', form: value.meta.form }))
    .exhaustive()
}

function labelSource(event: SourceEvent) {
  return matchBy(event, ['meta', EVENT_KIND])
    .with('user', (value) => `User: ${value.meta.name}`)
    .with('system', (value) => `System: ${String(value.meta.code)}`)
    .exhaustive()
}
```

Checked example: [`examples/05-match-by-nested-path.ts`](../../examples/05-match-by-nested-path.ts).

A path through an optional or nullish property reads `undefined` when that property is missing. A handler for a tag that is not `undefined` therefore sees the property as required and not nullish (`geo?: Geo` becomes `geo: Geo` for `matchBy(value, 'geo.kind').with('gps', ...)`); a handler for `undefined` keeps it optional.

- A dot in a string path always means nesting. Use a tuple path for a literal key such as `'a.b'`.
- Autocomplete suggests only paths that end in a finite tag-like type: a union of string, number or boolean literals. You can still type a path to a broad leaf such as a `number` coordinate and match it with a fallback; the editor just does not suggest it.
- Tuple paths autocomplete one segment at a time.

## Chain branches with `.with`

`.with(...tags, handler)` takes one or more tags and a handler. Chain branches and end with `.exhaustive()` or `.otherwise(handler)`:

```ts
function sessionLabel(event: SessionEvent) {
  return matchBy(event, 'type')
    .with('start', 'resume', (value) => `active since ${String(value.at)}`)
    .with('stop', (value) => `stopped: ${value.reason}`)
    .with('error', (value) => `failed: ${value.message}`)
    .exhaustive()
}
```

Use this as the default for application code: the control flow reads top to bottom, each handler infers its parameter, and nothing is allocated for a case map.

## Add a runtime condition with `.when`

`.when(predicate, handler)` adds a branch that runs when the predicate returns true, without leaving `matchBy`. A type guard narrows the handler parameter and removes the guarded type from what is left, as on `match(...)`.

```ts
type PointerEvent = { type: 'click'; x: number } | { type: 'submit'; form: string }
declare const pointerEvent: PointerEvent

const pointerLabel = matchBy(pointerEvent, 'type')
  .when(
    (value) => value.type === 'click' && value.x > 100,
    () => 'far-click',
  )
  .with('click', (value) => `click:${String(value.x)}`)
  .with('submit', (value) => `submit:${value.form}`)
  .exhaustive()
```

A guard you declared against the original union still applies after earlier branches narrowed a member. An inline guard's parameter has the narrowed remaining type, so annotate it with the original type (`(value: State): value is ...`) or guard against `Extract<typeof value, ...>`.

## Pick a `.cases(...)` form

`.cases(...)` is an exhaustive terminal that takes every branch at once. It has three input shapes:

| Shape                          | Use it when                                                                    | Limits                                                              |
| ------------------------------ | ------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| Object map `{ tag: fn }`       | a compact map reads best and the code is not in a hot loop                     | no `null` or `undefined` tags, no keys that collide once normalized |
| Callback `(group) => [...]`    | several tags share a handler and you want annotation-free inference            | none: every discriminant works                                      |
| Entry array `[[tag, fn], ...]` | cases are generated or reordered, or tags are `null`, `undefined` or colliding | broad runtime arrays cannot prove exhaustiveness                    |

### Map tags to handlers

An object map is exact: it needs a handler for every tag and rejects extra keys. It takes string, number, symbol and boolean tags as long as their object keys do not collide.

```ts
function auditCartAction(action: CartAction) {
  return matchBy(action, 'type').cases({
    addItem: (value) => ({ category: 'inventory', sku: value.sku, quantity: value.quantity }),
    applyCoupon: (value) => ({ category: 'pricing', code: value.code, percentOff: value.percentOff }),
    clearCart: (value) => ({ category: 'lifecycle', reason: value.reason }),
  })
}
```

An inline map is created again on every call, handlers included, and validated each time. Keep it for ordinary code. In a hot path, use [`matchBy.handler`](#compile-a-reusable-dispatcher), which keeps inference, or hoist the map, which loses it:

```ts
const cartAuditCases = {
  addItem: (value: Extract<CartAction, { type: 'addItem' }>) => value.sku,
  applyCoupon: (value: Extract<CartAction, { type: 'applyCoupon' }>) => value.code,
  clearCart: (value: Extract<CartAction, { type: 'clearCart' }>) => value.reason,
}

function auditCartActionHot(action: CartAction) {
  return matchBy(action, 'type').cases(cartAuditCases)
}
```

The [benchmarks page](../benchmarks.md#runtime) explains how to measure each shape.

Two keys need care. `1` and `'1'` (or `true` and `'true'`) become the same object key, so the map cannot tell them apart; use grouped cases or entries. A bare `__proto__:` key is special JavaScript syntax; write `['__proto__']`, or use grouped cases or entries.

### Group tags in a callback

The callback form gets a local `group` helper. Handlers keep annotation-free inference, and every discriminant works, `null` and `undefined` included:

```ts
function sessionStatus(event: SessionEvent) {
  return matchBy(event, 'type').cases((group) => [
    group('start', 'resume', (value) => ({ status: 'active', at: value.at })),
    group('stop', (value) => ({ status: 'stopped', reason: value.reason })),
    group('error', (value) => ({ status: 'failed', message: value.message })),
  ])
}
```

Checked example: [`examples/07-grouped-cases.ts`](../../examples/07-grouped-cases.ts).

`group` takes its tags two ways:

- Variadic, `group('start', 'resume', handler)`: the handler is always the last argument, and the editor suggests tags while you type. Prefer it for inline groups.
- An array, `group(['start', 'resume'], handler)`: no `as const` needed, and it reads well when the tags belong together, but editors may not suggest tags inside the nested array.

A group can hold one tag (`group('stop', handler)`) or any number. For exhaustiveness, array tags must be known statically: an inline literal array counts, a runtime `readonly ('start' | 'resume')[]` does not.

### List entries

Entry arrays are exhaustive and suit cases that are generated, reordered, or keyed by values an object cannot hold:

```ts
type LoadState =
  | { kind: 'ready'; data: string }
  | { kind: 'failed'; reason: string }
  | { kind: null }
  | { kind?: undefined }

declare const loadState: LoadState

const loadLabel = matchBy(loadState, 'kind').cases([
  ['ready', (value) => value.data],
  [[null, undefined], () => 'empty'],
  ['failed', (value) => value.reason],
])
```

Each entry is one of:

- `[tag, handler]` for one tag;
- `[[tag1, tag2], handler]` for a static group;
- `group(tag, handler)`, `group(tag1, tag2, ...moreTags, handler)` or `group(tags, handler)`.

Inline entry arrays infer each handler from its tags. In `.partial([...])`, grouped arrays keep tag suggestions while you edit them. While you edit an exhaustive `.cases([...])`, the missing-case error stays on until the list is complete, so the callback form gives better tag suggestions for grouped exhaustive cases. A runtime array of entries works at runtime, but TypeScript cannot prove it covers every tag.

### Reuse groups with the exported `group`

The exported `group(...)` builds entries before any `.cases(...)` call, so it suits groups you reuse, especially when the handler does not need the narrowed value:

```ts
const reusableStatusCases = [
  group(['start', 'resume'], () => 'active'),
  group('stop', () => 'inactive'),
  group('error', () => 'inactive'),
]

const sessionActivity = matchBy(sessionEvent, 'type').cases(reusableStatusCases)
```

Because it has no context yet, TypeScript cannot always infer handler parameters from the later `matchBy` call, and complex prebuilt arrays can need parameter annotations. Use the callback `group` when you want inference.

## Handle some tags with `.partial`

`.partial(...)` takes the same object maps, entry arrays and callbacks as `.cases(...)` but is not exhaustive. End it with `.otherwise(handler)`:

```ts
type CheckoutAction =
  | { type: 'addItem'; cartId: string; sku: string; quantity: number }
  | { type: 'updateQuantity'; cartId: string; sku: string; quantity: number }
  | { type: 'applyCoupon'; cartId: string; code: string }
  | { type: 'checkout'; cartId: string; total: number }
  | { type: 'noop' }

function cartResponse(action: CheckoutAction) {
  return matchBy(action, 'type')
    .partial({
      checkout: (value) => ({ screen: 'payment', cartId: value.cartId, total: value.total }),
    })
    .otherwise(() => ({ screen: 'cart' }))
}

function cartReview(action: CheckoutAction) {
  return matchBy(action, 'type')
    .partial([
      [
        ['addItem', 'updateQuantity'],
        (value) => ({ type: 'inventoryCheck', sku: value.sku, quantity: value.quantity }),
      ],
      ['applyCoupon', (value) => ({ type: 'discountPreview', cartId: value.cartId, code: value.code })],
    ])
    .otherwise(() => ({ type: 'noReview' }))
}

function cartReviewWithGroups(action: CheckoutAction) {
  return matchBy(action, 'type')
    .partial((group) => [
      group('addItem', 'updateQuantity', (value) => ({
        type: 'inventoryCheck',
        sku: value.sku,
        quantity: value.quantity,
      })),
    ])
    .otherwise(() => ({ type: 'noReview' }))
}
```

Checked example: [`examples/15-match-by-with-partial.ts`](../../examples/15-match-by-with-partial.ts).

## Compile a reusable dispatcher

`matchBy.handler<TValue>()(path)` builds a `(value: TValue) => Output` function once. A matcher made only of tags compiles to a lookup table: one lookup per call, no builder and no case map allocated. Path completion, tag completion and handler inference work as on `matchBy(...)`.

```ts
const describeCartAction = matchBy
  .handler<CartAction>()('type')
  .cases({
    addItem: (action) => action.sku,
    applyCoupon: (action) => action.code,
    clearCart: (action) => action.reason,
  })

const cartLabels = cartActions.map(describeCartAction)
```

Use it in hot loops, `.map(...)` callbacks and reusable event routers. It gives the speed of a hoisted case map without the `Extract<...>` annotations. The `no-inline-cases-in-loop` ESLint rule points here when it finds an inline map in a loop ([ESLint guide](eslint-rules.md#no-inline-cases-in-loop)).

## Runtime behavior

If no branch matches at runtime, `.cases(...)` and `.exhaustive()` throw `NonExhaustiveMatchError` with `matcher`, `path`, `tag` and `valuePreview` set where they are known. If a path segment is missing, the tag read is `undefined`; when that is a valid state, handle it with entries or grouped cases.

## Await the input with `matchBy.promise`

`matchBy.promise(valueOrPromise, path)` has every case shape above and awaits the input first ([promises guide](promises.md#dispatch-on-a-promised-discriminant)).
