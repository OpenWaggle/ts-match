# Patterns reference

Every `P` helper, its named export, what it matches and its rules. `bun run test:docs` checks that this table lists exactly the members of `P` and that each named export is the same helper. The [structural patterns guide](../guides/structural-patterns.md) shows them in use.

Plain values are patterns too: a literal matches by `Object.is`, an object pattern matches the keys it names, and an array is an exact tuple.

| `P` helper                                   | Named export              | Matches                                       | Rules                                                                                                               |
| -------------------------------------------- | ------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `P._`                                        | `pWildcard`               | anything                                      | The handler receives the original value.                                                                            |
| `P.any`                                      | `pAny`                    | anything                                      | Alias of `P._`.                                                                                                     |
| `P.string`                                   | `pString`                 | strings                                       | Narrows to `string`.                                                                                                |
| `P.number`                                   | `pNumber`                 | numbers                                       | Includes `NaN` and infinities; use `P.finite` or `P.integer` for stricter checks.                                   |
| `P.boolean`                                  | `pBoolean`                | booleans                                      | Narrows to `boolean`.                                                                                               |
| `P.bigint`                                   | `pBigint`                 | bigints                                       | Narrows to `bigint`.                                                                                                |
| `P.symbol`                                   | `pSymbol`                 | symbols                                       | Narrows to `symbol`.                                                                                                |
| `P.null`                                     | `pNull`                   | `null`                                        |                                                                                                                     |
| `P.undefined`                                | `pUndefined`              | `undefined`                                   |                                                                                                                     |
| `P.nan`                                      | `pNan`                    | `NaN`                                         | Uses `Number.isNaN`.                                                                                                |
| `P.finite`                                   | `pFinite`                 | finite numbers                                | Uses `Number.isFinite`.                                                                                             |
| `P.integer`                                  | `pInteger`                | integers                                      | Uses `Number.isInteger`.                                                                                            |
| `P.regex(regex)`                             | `pRegex`                  | strings `regex` accepts                       | Requires a `RegExp` and never coerces non-strings. Starts at `lastIndex = 0` and restores the original `lastIndex`. |
| `P.date`                                     | `pDate`                   | valid `Date` instances                        | Rejects Invalid Date; `P.instanceOf(Date)` accepts any `Date`.                                                      |
| `P.error`                                    | `pError`                  | `Error` instances                             | Includes subclasses such as `TypeError` and your own errors.                                                        |
| `P.regexp`                                   | `pRegexp`                 | `RegExp` instances                            | Matches regex objects; `P.regex(regex)` matches strings.                                                            |
| `P.nullish`                                  | `pNullish`                | `null` or `undefined`                         | Does not match an absent property unless wrapped in `P.optional(...)`.                                              |
| `P.falsy`                                    | `pFalsy`                  | values where `!value` is true                 | Includes `NaN`. Broad primitive types narrow conservatively.                                                        |
| `P.truthy`                                   | `pTruthy`                 | values where `Boolean(value)` is true         |                                                                                                                     |
| `P.temporal`                                 | `pTemporal`               | any Temporal value object                     | Matches nothing when `globalThis.Temporal` is missing.                                                              |
| `P.temporalInstant`                          | `pTemporalInstant`        | `Temporal.Instant` instances                  | Checks constructor identity when Temporal exists.                                                                   |
| `P.temporalPlainDate`                        | `pTemporalPlainDate`      | `Temporal.PlainDate` instances                | Checks constructor identity when Temporal exists.                                                                   |
| `P.temporalPlainTime`                        | `pTemporalPlainTime`      | `Temporal.PlainTime` instances                | Checks constructor identity when Temporal exists.                                                                   |
| `P.temporalPlainDateTime`                    | `pTemporalPlainDateTime`  | `Temporal.PlainDateTime` instances            | Checks constructor identity when Temporal exists.                                                                   |
| `P.temporalZonedDateTime`                    | `pTemporalZonedDateTime`  | `Temporal.ZonedDateTime` instances            | Checks constructor identity when Temporal exists.                                                                   |
| `P.temporalDuration`                         | `pTemporalDuration`       | `Temporal.Duration` instances                 | Checks constructor identity when Temporal exists.                                                                   |
| `P.temporalPlainYearMonth`                   | `pTemporalPlainYearMonth` | `Temporal.PlainYearMonth` instances           | Checks constructor identity when Temporal exists.                                                                   |
| `P.temporalPlainMonthDay`                    | `pTemporalPlainMonthDay`  | `Temporal.PlainMonthDay` instances            | Checks constructor identity when Temporal exists.                                                                   |
| `P.literal(value)`                           | `pLiteral`                | one exact value or reference                  | Primitives match by value; objects, functions and arrays by reference.                                              |
| `P.union(...patterns)`                       | `pUnion`                  | any listed pattern                            | Needs at least one pattern. Keeps the selections of the branch that matched.                                        |
| `P.intersection(...patterns)`                | `pIntersection`           | every listed pattern on the same value        | Needs at least one pattern. Keeps captures only when every pattern matches.                                         |
| `P.exclude(pattern)`                         | `pExclude`                | values `pattern` rejects                      | Cannot contain `P.select(...)` or `P.collect(...)`.                                                                 |
| `P.optional(pattern)`                        | `pOptional`               | an absent property, `undefined`, or `pattern` | Selections inside an absent optional capture `undefined`.                                                           |
| `P.array(pattern)`                           | `pArray`                  | arrays whose items all match                  | Any length. Use `P.collect(...)` for captures.                                                                      |
| `P.nonEmptyArray(pattern)`                   | `pNonEmptyArray`          | non-empty arrays whose items all match        | Same capture rules as `P.array`.                                                                                    |
| `P.map(keyPattern, valuePattern)`            | `pMap`                    | `Map` instances whose entries all match       | Real `Map` instances only.                                                                                          |
| `P.map([keyPattern, valuePattern], ...)`     | `pMap`                    | `Map` instances with the required entries     | Each clause takes a distinct entry. Extra entries pass unless wrapped in `P.exact(...)`.                            |
| `P.set(valuePattern)`                        | `pSet`                    | `Set` instances whose values all match        | Real `Set` instances only.                                                                                          |
| `P.set(valuePattern, ...morePatterns)`       | `pSet`                    | `Set` instances with the required values      | Each clause takes a distinct value. Extra values pass unless wrapped in `P.exact(...)`.                             |
| `P.tuple([...])`                             | `pTuple`                  | an exact tuple                                | Same as a bare array pattern.                                                                                       |
| `P.rest(pattern)`                            | `pRest`                   | the remaining tuple items                     | Only as the last item of a tuple. Misuse throws `TypeError` at runtime.                                             |
| `P.exact(pattern)`                           | `pExact`                  | `pattern` with no extras                      | Rejects extra enumerable own object keys, deeply, and extra required `Map`/`Set` entries. Not for cyclic graphs.    |
| `P.when(predicate)`                          | `pWhen`                   | values the predicate accepts                  | A type guard narrows. Can be nested.                                                                                |
| `P.instanceOf(Constructor)`                  | `pInstanceOf`             | `value instanceof Constructor`                |                                                                                                                     |
| `P.select()`                                 | `pSelect`                 | anything, passed to the handler               | At most one anonymous select per pattern.                                                                           |
| `P.select(name)`                             | `pSelect`                 | anything, under `name`                        | The handler receives an object of named selections.                                                                 |
| `P.select(name, pattern)`                    | `pSelect`                 | `pattern`, under `name`                       | Checks and captures at once.                                                                                        |
| `P.collect(name, pattern)`                   | `pCollect`                | repeated values matching `pattern`            | Only inside repeated containers. The handler receives `name: T[]`.                                                  |
| `P.record(keyPattern, valuePattern)`         | `pRecord`                 | plain record objects                          | Rejects arrays, class instances, `Map`, `Set`, `Date`, `RegExp` and primitives. Empty records match.                |
| `P.nonEmptyRecord(keyPattern, valuePattern)` | `pNonEmptyRecord`         | non-empty plain record objects                | As `P.record`, with at least one enumerable own key.                                                                |

## Where selections are allowed

- `P.select(...)` is rejected inside `P.array`, `P.nonEmptyArray`, `P.record`, `P.nonEmptyRecord`, `P.map` and `P.set`, because the capture would repeat. Use `P.collect(...)` there.
- `P.collect(...)` is valid only inside those repeated containers. It is a capture, not a filter: the inner pattern must match.
- `P.exclude(...)` contains neither, since it captures nothing from a value that did not match.
- A collection name cannot reuse a named selection's name and cannot sit next to an anonymous `P.select()`. Two collections with the same name append to one array.

Breaking one of these rules is a compile error ([diagnostics reference](diagnostics.md#invalid-pattern-helper-placement)).

## Object pattern semantics

- Keys come from `Reflect.ownKeys(...)`, symbols included.
- Values are read with normal property access: getters run and can throw, and inherited properties can match.
- A key whose pattern is not `P.optional(...)` must be present, so a pattern that cannot match `undefined` makes an optional property required in the handler (`{ geo: { lat: P.number } }` narrows `geo?: Geo` to `geo: Geo`).
- `P.exact(...)` rejects enumerable own keys the pattern does not name.
