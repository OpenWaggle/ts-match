# API reference

Every export of every entry point of `@openwaggle/ts-match`. `bun run test:docs` compares each entry point section below with what the built package exports, so a name that is missing here or no longer exported fails the check.

## Entry points

| Specifier                           | What it has                                                       |
| ----------------------------------- | ----------------------------------------------------------------- |
| `@openwaggle/ts-match`              | everything below except the ESLint plugin and the error `preview` |
| `@openwaggle/ts-match/match`        | `match`, `matchAsync`, `matcher` and their builder types          |
| `@openwaggle/ts-match/match-by`     | `matchBy`, `matchByAsync`, `matcherBy` and their builder types    |
| `@openwaggle/ts-match/patterns`     | `P` and the named `p*` helpers                                    |
| `@openwaggle/ts-match/assertions`   | `isMatching`, `assertMatching`                                    |
| `@openwaggle/ts-match/errors`       | the error classes, `preview` and their metadata types             |
| `@openwaggle/ts-match/group`        | `group`                                                           |
| `@openwaggle/ts-match/eslint`       | the ESLint plugin ([ESLint guide](../guides/eslint-rules.md))     |
| `@openwaggle/ts-match/SKILL.md`     | the shipped agent skill file                                      |
| `@openwaggle/ts-match/package.json` | the package manifest                                              |

Every module entry point has ESM (`import`) and CommonJS (`require`) builds and its own declarations. None has a default export except `/eslint`.

## `@openwaggle/ts-match`

### Functions, classes and `P`

| Export                    | Signature                                                                                           | Guide                                                                             |
| ------------------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `match`                   | `match(value)` — synchronous structural matcher                                                     | [getting started](../guides/getting-started.md)                                   |
| `matchAsync`              | `matchAsync(valueOrPromise)` — promise-aware structural matcher                                     | [promises](../guides/promises.md)                                                 |
| `matcher`                 | `matcher<TValue>()` — reusable compiled structural matcher builder                                  | [getting started](../guides/getting-started.md#reuse-a-matcher)                   |
| `matchBy`                 | `matchBy(value, path)` — synchronous discriminant matcher                                           | [`matchBy`](../guides/match-by.md)                                                |
| `matchByAsync`            | `matchByAsync(valueOrPromise, path)` — promise-aware discriminant matcher                           | [promises](../guides/promises.md#dispatch-on-a-promised-discriminant)             |
| `matcherBy`               | `matcherBy<TValue>()(path)` — reusable compiled discriminant matcher builder                        | [`matchBy`](../guides/match-by.md#compile-a-reusable-dispatcher)                  |
| `group`                   | `group(tag, handler)`, `group(tag1, tag2, ...moreTags, handler)`, `group(tags, handler)`            | [`matchBy`](../guides/match-by.md#reuse-groups-with-the-exported-group)           |
| `isMatching`              | `isMatching(pattern, value)`, `isMatching(pattern)(value)`; both return a type guard                | [runtime boundaries](../guides/runtime-boundaries.md)                             |
| `assertMatching`          | `assertMatching(pattern, value)`; narrows `value`, throws `PatternMismatchError`                    | [runtime boundaries](../guides/runtime-boundaries.md)                             |
| `P`                       | frozen object holding every pattern helper                                                          | [patterns reference](patterns.md)                                                 |
| `NonExhaustiveMatchError` | `new NonExhaustiveMatchError(value, metadata?)`; thrown when runtime data reaches an unhandled case | [runtime boundaries](../guides/runtime-boundaries.md#nonexhaustivematcherror)     |
| `PatternMismatchError`    | `new PatternMismatchError(pattern, value, metadata?)`; thrown by `assertMatching`                   | [runtime boundaries](../guides/runtime-boundaries.md#read-a-patternmismatcherror) |

### Named pattern helpers

Each one is the same function or object as a `P` member: `pString` is `P.string`. The [patterns reference](patterns.md) pairs them.

- `pAny`, `pArray`, `pBigint`, `pBoolean`, `pCollect`, `pDate`, `pError`, `pExact`, `pExclude`, `pFalsy`, `pFinite`, `pInstanceOf`, `pInteger`, `pIntersection`, `pLiteral`, `pMap`, `pNan`, `pNonEmptyArray`, `pNonEmptyRecord`, `pNull`, `pNullish`, `pNumber`, `pOptional`, `pRecord`, `pRegex`, `pRegexp`, `pRest`, `pSelect`, `pSet`, `pString`, `pSymbol`, `pTemporal`, `pTemporalDuration`, `pTemporalInstant`, `pTemporalPlainDate`, `pTemporalPlainDateTime`, `pTemporalPlainMonthDay`, `pTemporalPlainTime`, `pTemporalPlainYearMonth`, `pTemporalZonedDateTime`, `pTruthy`, `pTuple`, `pUndefined`, `pUnion`, `pWhen`, `pWildcard`

### Types

Type-only exports, mostly for code that wraps ts-match. Application code normally relies on inference.

| Export                                                                                                                                                                                                                                        | What it is                                                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `InferPattern`                                                                                                                                                                                                                                | `InferPattern<typeof pattern>` is the type a pattern accepts                                                       |
| `MatchedValue`                                                                                                                                                                                                                                | `MatchedValue<TValue, TPattern>` narrows `TValue` by a pattern                                                     |
| `MatchByPath`                                                                                                                                                                                                                                 | `MatchByPath<TValue>`, the dot and tuple paths `matchBy` suggests for `TValue`                                     |
| `PropertyPath`                                                                                                                                                                                                                                | any `matchBy` path: `string \| readonly PropertyKey[]`                                                             |
| `Discriminant`                                                                                                                                                                                                                                | a `matchBy` tag: `PropertyKey \| boolean \| null \| undefined`                                                     |
| `Primitive`                                                                                                                                                                                                                                   | `string \| number \| boolean \| bigint \| symbol \| null \| undefined`                                             |
| `MatchPromiseResult`                                                                                                                                                                                                                          | `MatchPromiseResult<T>`, what safe terminals resolve to: `{ ok: true; value: T } \| { ok: false; error: unknown }` |
| `UnsetReturnType`                                                                                                                                                                                                                             | the default result type of a builder before `.returnType<T>()`                                                     |
| `CaseEntry`, `GroupedCaseEntry`, `GroupEntry`, `CasesEntry`                                                                                                                                                                                   | `.cases(...)` entries: `[tag, handler]`, `[[tags], handler]`, a `group(...)` result, and any of the three          |
| `AbstractConstructor`                                                                                                                                                                                                                         | the constructor shape `P.instanceOf(...)` accepts                                                                  |
| `PatternKind`                                                                                                                                                                                                                                 | the internal kind names of the built-in pattern objects                                                            |
| `WildcardPattern`, `PrimitivePattern`, `NanPattern`, `FinitePattern`, `IntegerPattern`, `RegexPattern`, `DatePattern`, `ErrorPattern`, `RegexpPattern`, `NullishPattern`, `FalsyPattern`, `TruthyPattern`, `LiteralPattern`                   | the types of the value helpers, from `P._` to `P.literal(value)`                                                   |
| `UnionPattern`, `IntersectionPattern`, `ExcludePattern`, `OptionalPattern`, `GuardPattern`, `GuardedValue`, `InstanceOfPattern`                                                                                                               | the types of `P.union`, `P.intersection`, `P.exclude`, `P.optional`, `P.when` and `P.instanceOf`                   |
| `ArrayPattern`, `NonEmptyArrayPattern`, `TuplePattern`, `RestPattern`, `RecordPattern`, `NonEmptyRecordPattern`, `MapPattern`, `MapEntryPattern`, `HomogeneousMapPattern`, `EntryMapPattern`, `SetPattern`, `ExactPattern`                    | the types of the collection helpers; `MapEntryPattern` is one required-entry clause of `P.map(...)`                |
| `SelectPattern`, `AnonymousSelectPattern`, `NamedSelectPattern`, `CollectPattern`                                                                                                                                                             | the types of `P.select()`, `P.select(name, pattern?)` and `P.collect(name, pattern)`                               |
| `TemporalPattern`, `TemporalPatternKind`                                                                                                                                                                                                      | the type of the Temporal helpers and the class names they check                                                    |
| `TemporalValue`, `TemporalInstantValue`, `TemporalPlainDateValue`, `TemporalPlainTimeValue`, `TemporalPlainDateTimeValue`, `TemporalZonedDateTimeValue`, `TemporalDurationValue`, `TemporalPlainYearMonthValue`, `TemporalPlainMonthDayValue` | the package's own Temporal value interfaces, so no `ESNext.Temporal` lib is needed                                 |

```ts
import type { InferPattern, MatchByPath, MatchPromiseResult } from '@openwaggle/ts-match'
import { P } from '@openwaggle/ts-match'

const userPattern = { id: P.string, role: P.union('admin', 'member') }

type UserPayload = InferPattern<typeof userPattern>
// { id: string; role: 'admin' | 'member' }

const userRolePath: MatchByPath<UserPayload> = 'role'

async function load() {
  const result: MatchPromiseResult<UserPayload> = { ok: true, value: { id: 'user-1', role: 'admin' } }
  return result
}
```

The types that guards, patterns and builders name are exported from the root and from the subpath that returns them, so a library compiled with `declaration: true` can export an `isMatching` guard, a `P.*` pattern or an unfinished builder without a type annotation. `GuardedValue<TValue, TPattern>` is the type `isMatching` and `assertMatching` narrow to. `UnsetReturnType` is the default last type argument of a builder before `.returnType<T>()`; it exists only so declarations can name that builder.

### Builder methods

| Method                                                   | On                           | What it does                                                                                              |
| -------------------------------------------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------- |
| `.with(pattern, handler)`, `.with(...patterns, handler)` | `match` builders             | adds a branch for one or more patterns                                                                    |
| `.with(...tags, handler)`                                | `matchBy` builders           | adds a branch for one or more tags                                                                        |
| `.when(predicate, handler)`                              | every builder                | adds a branch for a predicate; a type guard narrows                                                       |
| `.returnType<T>()`                                       | every builder                | checks every later handler and the terminal against `T`                                                   |
| `.cases(cases)`                                          | `matchBy` builders           | exhaustive terminal taking an object map, an entry array or a `(group) => [...]` callback                 |
| `.partial(cases)`                                        | `matchBy` builders           | the `.cases` shapes without exhaustiveness; end with `.otherwise(...)`                                    |
| `.exhaustive()`                                          | every builder                | terminal; compiles only when every case is handled; throws `NonExhaustiveMatchError` at runtime otherwise |
| `.otherwise(handler)`                                    | every builder                | terminal; the handler receives the remaining type                                                         |
| `.safeExhaustive()`                                      | `matchAsync`, `matchByAsync` | like `.exhaustive()`, resolves to `MatchPromiseResult<T>` instead of rejecting                            |
| `.safeOtherwise(handler)`                                | `matchAsync`, `matchByAsync` | like `.otherwise(...)`, resolves to `MatchPromiseResult<T>` instead of rejecting                          |

On `matcher<T>()` and `matcherBy<T>()(path)`, the terminal returns a function `(value: T) => Output` instead of a result.

## `@openwaggle/ts-match/match`

| Export                    | What it is                                       |
| ------------------------- | ------------------------------------------------ |
| `match`                   | the same function as the root export             |
| `matchAsync`              | the same function as the root export             |
| `matcher`                 | the same function as the root export             |
| `MatchFunction`           | the function type of `match`                     |
| `MatchAsyncFunction`      | the function type of `matchAsync`                |
| `MatcherFunction`         | the function type of `matcher`                   |
| `SyncMatchBuilder`        | the builder `match(value)` returns               |
| `PromiseMatchBuilder`     | the builder `matchAsync(valueOrPromise)` returns |
| `SyncMatchHandlerBuilder` | the builder `matcher<TValue>()` returns          |
| `MatchedValue`            | as in the root types                             |
| `MatchPromiseResult`      | as in the root types                             |
| `UnsetReturnType`         | as in the root types                             |

Builder types are for libraries that take a partly built matcher and return it.

## `@openwaggle/ts-match/match-by`

| Export                      | What it is                                                                     |
| --------------------------- | ------------------------------------------------------------------------------ |
| `matchBy`                   | the same function as the root export                                           |
| `matchByAsync`              | the same function as the root export                                           |
| `matcherBy`                 | the same function as the root export                                           |
| `MatchByFunction`           | the function type of `matchBy`                                                 |
| `MatchByAsyncFunction`      | the function type of `matchByAsync`                                            |
| `MatcherByFunction`         | the function type of `matcherBy`                                               |
| `SyncMatchByBuilder`        | the builder `matchBy(value, path)` returns                                     |
| `PromiseMatchByBuilder`     | the builder `matchByAsync(valueOrPromise, path)` returns                       |
| `SyncMatchByHandlerBuilder` | the builder `matcherBy<TValue>()(path)` returns                                |
| `MatchByHandlerFactory`     | the path selector `matcherBy<TValue>()` returns                                |
| `MatchByBuilder`            | `SyncMatchByBuilder` or `PromiseMatchByBuilder`, chosen by a boolean parameter |
| `MatchByPath`               | as in the root types                                                           |
| `MatchPromiseResult`        | as in the root types                                                           |
| `UnsetReturnType`           | as in the root types                                                           |

## `@openwaggle/ts-match/patterns`

The same objects as the root exports:

- `P`
- `pAny`, `pArray`, `pBigint`, `pBoolean`, `pCollect`, `pDate`, `pError`, `pExact`, `pExclude`, `pFalsy`, `pFinite`, `pInstanceOf`, `pInteger`, `pIntersection`, `pLiteral`, `pMap`, `pNan`, `pNonEmptyArray`, `pNonEmptyRecord`, `pNull`, `pNullish`, `pNumber`, `pOptional`, `pRecord`, `pRegex`, `pRegexp`, `pRest`, `pSelect`, `pSet`, `pString`, `pSymbol`, `pTemporal`, `pTemporalDuration`, `pTemporalInstant`, `pTemporalPlainDate`, `pTemporalPlainDateTime`, `pTemporalPlainMonthDay`, `pTemporalPlainTime`, `pTemporalPlainYearMonth`, `pTemporalZonedDateTime`, `pTruthy`, `pTuple`, `pUndefined`, `pUnion`, `pWhen`, `pWildcard`

## `@openwaggle/ts-match/assertions`

| Export           | What it is                           |
| ---------------- | ------------------------------------ |
| `isMatching`     | the same function as the root export |
| `assertMatching` | the same function as the root export |
| `GuardedValue`   | as in the root types                 |

## `@openwaggle/ts-match/errors`

| Export                    | What it is                                                                          |
| ------------------------- | ----------------------------------------------------------------------------------- |
| `NonExhaustiveMatchError` | the same class as the root export                                                   |
| `PatternMismatchError`    | the same class as the root export                                                   |
| `preview`                 | `preview(value)` formats a value or a `P.*` pattern the way the error messages do   |
| `MatchErrorMetadata`      | `{ matcher?, key?, path?, tag? }`, the second argument of `NonExhaustiveMatchError` |
| `PatternMismatchMetadata` | `{ mismatchPath?, reason? }`, the third argument of `PatternMismatchError`          |

The error properties are listed in the [runtime boundaries guide](../guides/runtime-boundaries.md#read-a-patternmismatcherror).

## `@openwaggle/ts-match/group`

| Export       | What it is                           |
| ------------ | ------------------------------------ |
| `group`      | the same function as the root export |
| `GroupEntry` | as in the root types                 |

## `@openwaggle/ts-match/eslint`

| Export                                                                                                                                                                                                                                                                | What it is                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `default`, `tsMatchEslintPlugin`                                                                                                                                                                                                                                      | the plugin: `{ meta, rules, configs }`                                                       |
| `configs`                                                                                                                                                                                                                                                             | the `recommended` and `strict` flat-config presets                                           |
| `rules`                                                                                                                                                                                                                                                               | the four rule modules, keyed by rule name without the `ts-match/` prefix                     |
| `meta`                                                                                                                                                                                                                                                                | `{ name: '@openwaggle/ts-match/eslint' }`                                                    |
| `TsMatchEslintPlugin`, `TsMatchPluginConfigs`, `TsMatchPluginRules`, `TsMatchFlatConfig`, `TsMatchRuleModule`, `TsMatchRuleMeta`, `TsMatchRuleContext`, `TsMatchRuleListener`, `TsMatchReportDescriptor`, `TsMatchRuleEntry`, `TsMatchRuleSeverity`, `TsMatchAstNode` | structural types for the plugin, its configs and rules that do not import ESLint's own types |

The rules and presets are described in the [ESLint guide](../guides/eslint-rules.md).
