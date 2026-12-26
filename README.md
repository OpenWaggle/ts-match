# ts-match

[![npm version](https://img.shields.io/npm/v/%40openwaggle%2Fts-match.svg)](https://www.npmjs.com/package/@openwaggle/ts-match)

Exhaustive matching for TypeScript discriminated unions: `matchBy(value, 'type')` for the common case, structural patterns when one key is not enough, handlers that see the narrowed type, and zero runtime dependencies.

## Install

```bash
npm install @openwaggle/ts-match
pnpm add @openwaggle/ts-match
yarn add @openwaggle/ts-match
bun add @openwaggle/ts-match
```

It needs Node 20 or later and TypeScript 6.0.2 or later.

Coming from `@diegogbrisa/ts-match`? `@openwaggle/ts-match` is a drop-in replacement: `1.7.x` has no breaking changes from `1.6.2`. Replace the package name in `package.json`, your imports and any skill references.

## Quick start

`matchBy(value, path)` handles a discriminated union when one key decides the branch. Each handler receives the whole value, narrowed to its tag:

```ts
import { matchBy } from '@openwaggle/ts-match'

type CartAction =
  | { type: 'addItem'; sku: string; quantity: number }
  | { type: 'applyCoupon'; code: string; percentOff: number }
  | { type: 'clearCart'; reason: 'user' | 'timeout' }

function planCartOperation(action: CartAction) {
  return matchBy(action, 'type')
    .with('addItem', (action) => ({ type: 'lineItemAdded', sku: action.sku, quantity: action.quantity }))
    .with('applyCoupon', (action) => ({ type: 'discountApplied', multiplier: 1 - action.percentOff / 100 }))
    .with('clearCart', (action) => ({ type: 'cartCleared', reason: action.reason }))
    .exhaustive()
}
```

Add a fourth action and `.exhaustive()` stops compiling until it has a handler. With a `switch`, you get that only if you remember the `default` branch that assigns the value to `never`.

When the branch depends on more than one key, `match(value)` takes structural patterns:

```ts
import { match, P } from '@openwaggle/ts-match'

type Response =
  | { ok: true; body: { items: readonly string[] } }
  | { ok: false; error: { code: 'not-found' | 'rate-limited'; retryAfter?: number } }
declare const response: Response

const summary = match(response)
  .with({ ok: true, body: { items: P.select() } }, (items) => `${String(items.length)} items`)
  .with({ ok: false, error: { code: 'not-found' } }, () => 'not found')
  .with({ ok: false, error: { retryAfter: P.number } }, ({ error }) => `retry in ${String(error.retryAfter)}s`)
  .otherwise(() => 'try again later')
```

## When to use it

Reach for ts-match for reducers and event routers, UI state, API result unions, and nested object or tuple checks where a `switch` gets long. It gives you:

- exhaustiveness checks without a hand-written `assertNever`;
- handler parameters narrowed without casts;
- object, tuple, array, record, `Map` and `Set` patterns, with captures passed to the handler;
- matching on promises, with terminals that return failures as values;
- `isMatching` and `assertMatching` for data from outside your types;
- `ts-match:` compiler errors that name the mistake.

Keep a plain `if` or `switch` when it is already the clearest code. ts-match is for the branching that gets hard to read, not for every condition.

It costs more than ts-pattern: a larger bundle and more type instantiations in most scenarios, and a few slower runtime scenarios. The [benchmarks page](docs/benchmarks.md) has the numbers.

## Documentation

Guides:

- [Getting started](docs/guides/getting-started.md): imports, terms, `match`, `.returnType`, reusable matchers.
- [Discriminated unions](docs/guides/discriminated-unions.md): `matchBy` for reducers and event routers.
- [Structural patterns](docs/guides/structural-patterns.md): objects, tuples, `Map` and `Set`, selections and collections.
- [`matchBy`](docs/guides/match-by.md): paths, `.cases(...)`, grouped tags, `.partial(...)` and compiled handlers.
- [Promises](docs/guides/promises.md): `match.promise`, `matchBy.promise` and safe terminals.
- [Runtime boundaries](docs/guides/runtime-boundaries.md): `isMatching`, `assertMatching` and the error classes.
- [ESLint rules](docs/guides/eslint-rules.md): the `recommended` and `strict` presets and each rule.
- [Migrating from ts-pattern](docs/guides/migrating-from-ts-pattern.md).

Reference:

- [API](docs/reference/api.md): every export of every entry point.
- [Patterns](docs/reference/patterns.md): every `P` helper and its named export.
- [Diagnostics](docs/reference/diagnostics.md): every `ts-match:` compiler error and its fix.
- [Limitations and tradeoffs](docs/reference/limitations.md).
- [Examples](docs/reference/examples.md): 17 files that compile and run in CI.
- [Benchmarks](docs/benchmarks.md): type cost, bundle size and runtime, next to ts-pattern.

## Agent skill

The package ships an agent skill matched to its version, [`skills/ts-match/SKILL.md`](skills/ts-match/SKILL.md). Install it with the Agent Skills CLI, which works with Claude Code, Codex, Cursor, Antigravity and OpenCode:

```bash
npx skills add OpenWaggle/ts-match
```

Or copy it from your installed package into `.agents/skills/ts-match/` with the package's `ts-match` bin:

```bash
pnpm exec ts-match skill install
```

`--target claude` installs into `.claude/skills/ts-match/` instead (`cursor` and `all` work too), `--symlink` links rather than copies, and `pnpm exec ts-match skill print` prints the skill.

## ESLint rules

`@openwaggle/ts-match/eslint` adds optional ESLint v9+ flat-config rules. They need no type information and add no dependencies:

```js
import tsMatch from '@openwaggle/ts-match/eslint'

export default [tsMatch.configs.recommended]
```

The [ESLint guide](docs/guides/eslint-rules.md) explains the `recommended` and `strict` presets and each rule:

- [`require-terminal`](docs/guides/eslint-rules.md#require-terminal): a `match` or `matchBy` chain must end with a terminal.
- [`no-inline-cases-in-loop`](docs/guides/eslint-rules.md#no-inline-cases-in-loop): no inline `.cases({...})` maps rebuilt in loops.
- [`prefer-match-by`](docs/guides/eslint-rules.md#prefer-match-by): use `matchBy` when every branch tests one key.
- [`no-switch`](docs/guides/eslint-rules.md#no-switch): no `switch` statements; an error in `strict`, off in `recommended`.

## Package

- ESM first, with CommonJS builds for `require(...)` and scripts.
- Node 20 or later.
- TypeScript 6.0.2 or later, the floor `bun run test:type:compat` checks in CI. On 5.x, handler return literals widen to `string`.
- Zero runtime dependencies and `sideEffects: false`.

## Acknowledgements

ts-match was inspired by the excellent work Gabriel Vergnaud has done on [ts-pattern](https://github.com/gvergnaud/ts-pattern).

ts-pattern set a very high bar for ergonomic, type-safe pattern matching in TypeScript. I built ts-match independently because I wanted to explore a smaller ESM-first library with a different emphasis: `matchBy` for discriminant/path dispatch, promise-aware matchers, named `p*` helper exports, and runtime semantics that fit my own preferences.

ts-match is not affiliated with ts-pattern.

## Contributing

The repository uses [Bun](https://bun.sh) for development; the published package runs on Node 20+ with any package manager. Run every check, budgets included, with:

```bash
bun run check
```

[`AGENTS.md`](https://github.com/OpenWaggle/ts-match/blob/main/AGENTS.md) lists the other commands. Release notes are in [`CHANGELOG.md`](CHANGELOG.md), the release process in [`docs/release.md`](docs/release.md), and design decisions in [`docs/design.md`](docs/design.md) and the [ADRs](https://github.com/OpenWaggle/ts-match/tree/main/docs/adr).
