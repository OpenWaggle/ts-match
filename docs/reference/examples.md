# Examples

Each file in [`examples/`](../../examples/) compiles and runs in CI. Run them all with `bun run test:examples` in a clone of the repository. The examples also ship in the npm package.

| File                                                                                          | Shows                                              | APIs                                                         |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------ |
| [`01-basic-match.ts`](../../examples/01-basic-match.ts)                                       | basic matching and fallback                        | `match`, `.with`, `.otherwise`, `P`                          |
| [`02-exhaustive-discriminated-union.ts`](../../examples/02-exhaustive-discriminated-union.ts) | an exhaustive reducer                              | `matchBy`, `.with`, `.exhaustive`                            |
| [`03-match-promise.ts`](../../examples/03-match-promise.ts)                                   | structural matching on a promise, safe terminals   | `match.promise`, `P.select`, safe terminals                  |
| [`04-match-by-direct-key.ts`](../../examples/04-match-by-direct-key.ts)                       | direct-key dispatch and object maps                | `matchBy.with`, `matchBy.cases`                              |
| [`05-match-by-nested-path.ts`](../../examples/05-match-by-nested-path.ts)                     | dot paths and tuple symbol paths                   | `matchBy`                                                    |
| [`06-match-by-promise.ts`](../../examples/06-match-by-promise.ts)                             | dispatch on a promised discriminant                | `matchBy.promise`, `.with`, `.exhaustive`                    |
| [`07-grouped-cases.ts`](../../examples/07-grouped-cases.ts)                                   | grouped tags, `null`, `undefined`, reusable groups | `matchBy`, callback `group`, exported `group`                |
| [`08-pattern-helpers.ts`](../../examples/08-pattern-helpers.ts)                               | `P` helpers                                        | `P`, `match`, `isMatching`                                   |
| [`09-named-helper-imports.ts`](../../examples/09-named-helper-imports.ts)                     | named `p*` imports                                 | `pString`, `pNumber`, `pUnion`, `pOptional`, `pSelect`       |
| [`10-is-matching.ts`](../../examples/10-is-matching.ts)                                       | type guards and filtering                          | `isMatching`, `P`                                            |
| [`11-assert-matching.ts`](../../examples/11-assert-matching.ts)                               | boundary assertion and narrowing                   | `assertMatching`, `P`                                        |
| [`12-error-handling.ts`](../../examples/12-error-handling.ts)                                 | error classes and previews                         | `PatternMismatchError`, `NonExhaustiveMatchError`, `preview` |
| [`13-real-world-events.ts`](../../examples/13-real-world-events.ts)                           | event routing and nested selection                 | `match`, `matchBy`, `P.select`                               |
| [`14-performance-friendly-hoisting.ts`](../../examples/14-performance-friendly-hoisting.ts)   | hot paths that keep inference                      | `matchBy.with`, hoisted `isMatching`, `P.exact`              |
| [`15-match-by-with-partial.ts`](../../examples/15-match-by-with-partial.ts)                   | object and tuple partial fallback                  | `matchBy.partial`, `.otherwise`                              |
| [`16-convenience-helpers.ts`](../../examples/16-convenience-helpers.ts)                       | value helpers and Temporal availability            | `P.regex`, `P.date`, `P.temporalInstant`, `P.truthy`         |
| [`17-collection-helpers.ts`](../../examples/17-collection-helpers.ts)                         | `Map`, `Set` and collection captures               | `P.map`, `P.set`, `P.collect`, `P.exact`                     |

`bun run test:examples` also checks that no example imports from `src` or `dist`, uses a type assertion other than `as const`, or contains a `switch`.
