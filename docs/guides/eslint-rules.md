# ESLint rules

`@openwaggle/ts-match/eslint` is an ESLint v9+ flat-config plugin with four rules. They catch a chain without a terminal, a case map rebuilt in a loop, a `match` that should be a `matchBy`, and `switch` statements. The rules read only the syntax tree: they need no type information and no `parserOptions.project`, and the plugin adds no dependencies. Lint TypeScript files with a TypeScript parser such as `typescript-eslint`, as you already do.

## Turn the rules on

Add a preset to `eslint.config.js`:

```js
import tsMatch from '@openwaggle/ts-match/eslint'

export default [tsMatch.configs.recommended]
```

Use `tsMatch.configs.strict` instead to make every rule an error and ban `switch`. The plugin registers itself as `ts-match`, so you can override one rule after a preset:

```js
import tsMatch from '@openwaggle/ts-match/eslint'

export default [tsMatch.configs.strict, { rules: { 'ts-match/no-switch': 'off' } }]
```

| Rule                                                  | `recommended` | `strict` | Options                    |
| ----------------------------------------------------- | ------------- | -------- | -------------------------- |
| [`require-terminal`](#require-terminal)               | error         | error    | none                       |
| [`no-inline-cases-in-loop`](#no-inline-cases-in-loop) | warn          | error    | none                       |
| [`prefer-match-by`](#prefer-match-by)                 | warn          | error    | `{ checkSwitch: boolean }` |
| [`no-switch`](#no-switch)                             | off           | error    | none                       |

The rules recognise `match`, `matchAsync`, `matcher`, `matchBy`, `matchByAsync`, and `matcherBy` imported or required from `@openwaggle/ts-match`, `@openwaggle/ts-match/match` and `@openwaggle/ts-match/match-by`, renamed and namespace imports included. Type-only imports and shadowed names are ignored. Each message ends with the path of the shipped agent skill, `node_modules/@openwaggle/ts-match/skills/ts-match/SKILL.md`.

## `require-terminal`

Reports a `match`, `matchAsync`, `matcher`, `matchBy`, `matchByAsync`, or `matcherBy` chain that never reaches a terminal. Without one the chain does nothing.

```js
match(value).with('a', () => 1)
```

End it with the terminal its builder has:

| Builder                                | Terminals                                                                                     |
| -------------------------------------- | --------------------------------------------------------------------------------------------- |
| `match(...)`, `matcher<T>()`           | `.exhaustive()`, `.otherwise(...)`                                                            |
| `matchAsync(...)`                      | `.exhaustive()`, `.otherwise(...)`, `.safeExhaustive()`, `.safeOtherwise(...)`                |
| `matchBy(...)`, `matcherBy<T>()(path)` | `.exhaustive()`, `.otherwise(...)`, `.cases(...)`                                             |
| `matchByAsync(...)`                    | `.exhaustive()`, `.otherwise(...)`, `.cases(...)`, `.safeExhaustive()`, `.safeOtherwise(...)` |

A builder stored in a variable and finished later is fine: the rule follows `const`, `let` and `var` bindings through reassignments, ternaries, `||` and `??` fallbacks and aliases.

## `no-inline-cases-in-loop`

Reports `matchBy(...).cases({...})` and `.partial({...})` with an inline object inside a loop (`for`, `for...of`, `for...in`, `while`, `do...while`) or an array callback (`map`, `flatMap`, `filter`, `reduce`, `reduceRight`, `forEach`, `some`, `every`, `find`, `findIndex`). Such a map is rebuilt and validated on every iteration.

```js
const labels = items.map((item) => matchBy(item, 'type').cases({ ok: () => 1 }))
```

Hoist a compiled handler instead ([`matchBy` guide](match-by.md#compile-a-reusable-dispatcher)):

```js
const label = matcherBy()('type').cases({ ok: () => 1 })
const labels = items.map(label)
```

For `matchByAsync(...)` in a loop, await the input and reuse a hoisted `matcherBy<T>()(path)`, or use chained `.with(...)`. Chained `.with(...)` in a loop, a top-level `.cases({...})`, and a function declared inside a loop body are not reported.

## `prefer-match-by`

Reports an exhaustive `match`, `matchAsync` or `matcher` chain whose `.with(...)` branches all test one literal on the same key, such as `{ type: 'a' }` and `{ type: 'b' }`. `matchBy` reads that key once and looks the tag up ([discriminated unions guide](discriminated-unions.md)).

```js
const result = match(event)
  .with({ type: 'open' }, () => 1)
  .with({ type: 'close' }, () => 2)
  .exhaustive()
```

The message names the replacement: `matchBy(value, 'type')`, `matchByAsync(source, 'type')` or `matcherBy<T>()('type')`. It needs at least two branches and ignores chains with `.when(...)`, extra keys in a pattern, mixed keys, and non-exhaustive chains.

With `{ checkSwitch: true }` it also reports a `switch` on a member expression, such as `switch (event.type)`:

```js
import tsMatch from '@openwaggle/ts-match/eslint'

export default [tsMatch.configs.recommended, { rules: { 'ts-match/prefer-match-by': ['warn', { checkSwitch: true }] } }]
```

## `no-switch`

Reports every `switch` statement. On a member expression such as `switch (event.meta.kind)`, the message suggests `matchBy(event, 'meta.kind')`; on anything else it suggests `match(...)` or `matchBy(...)`. It is off in `recommended` and an error in `strict`.

## Plugin exports

The subpath exports the plugin as the default export and as `tsMatchEslintPlugin`, plus `rules`, `configs`, `meta` and structural types such as `TsMatchEslintPlugin` and `TsMatchRuleModule` that do not import ESLint's own types. The [API reference](../reference/api.md#openwagglets-matcheslint) lists them.
