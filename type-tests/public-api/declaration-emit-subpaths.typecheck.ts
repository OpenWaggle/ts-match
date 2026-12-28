/**
 * Declaration-emit fixture for a consumer that imports only subpaths (issue #55). tsc names an
 * emitted type through an entry point already in the program, so each subpath re-exports the types
 * its results print (`GuardedValue`, `UnsetReturnType`, `GroupEntry`). This file must not import
 * the root or `/patterns`: `dist/patterns/index.d.ts` references the root declarations and would
 * hide a missing subpath re-export. `scripts/smoke-tarball.ts` compiles it alone, with
 * `declaration: true`, against the tarball.
 */
import { assertMatching, isMatching } from '@openwaggle/ts-match/assertions'
import { NonExhaustiveMatchError } from '@openwaggle/ts-match/errors'
import { group } from '@openwaggle/ts-match/group'
import { match, matcher, matchAsync } from '@openwaggle/ts-match/match'
import { matchBy, matcherBy, matchByAsync } from '@openwaggle/ts-match/match-by'

type Event = { type: 'a'; n: number } | { type: 'b'; s: string }

export const isEventA = isMatching({ type: 'a' })
export const narrowEventA = (event: Event) => (isMatching({ type: 'a' }, event) ? event : null)
export function assertGeneric<TValue>(value: TValue) {
  assertMatching({ type: 'a' }, value)
  return value
}
export const handler = matcher<Event>()
export const handlerStage = matcher<Event>().with({ type: 'a' }, () => 1)
export const matchStart = (event: Event) => match(event)
export const matchPromise = (event: Promise<Event>) => matchAsync(event)
export const matchByHandler = matcherBy<Event>()('type')
export const matchByStage = (event: Event) => matchBy(event, 'type').with('a', (value) => value.n)
export const matchByPromise = (event: Promise<Event>) => matchByAsync(event, 'type')
export const groupEntry = group('a', (value: { n: number }) => value.n)
export const groupEntries = group(['a', 'b'], () => 0)
export const nonExhaustive = (value: unknown) => new NonExhaustiveMatchError(value)
