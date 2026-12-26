/**
 * The root, and each subpath for its own results, export every type an inferred ts-match type
 * prints, so a consumer with `declaration: true` can export guards, patterns and builders (issue
 * #55). The tarball smoke (`scripts/smoke-tarball.ts`) checks the emit itself with the
 * `declaration-emit*.typecheck.ts` fixtures.
 */
import * as root from '../../src/index.js'
import { isMatching, match, matchBy, P } from '../../src/index.js'
import type {
  EntryMapPattern,
  GroupEntry,
  GuardedValue,
  HomogeneousMapPattern,
  PrimitivePattern,
  UnsetReturnType,
} from '../../src/index.js'
import type { GuardedValue as SubpathGuardedValue } from '../../src/assertions/index.js'
import type { GroupEntry as SubpathGroupEntry } from '../../src/group/index.js'
import type {
  SyncMatchBuilder,
  SyncMatchHandlerBuilder,
  UnsetReturnType as MatchUnsetReturnType,
} from '../../src/match/index.js'
import type { SyncMatchByHandlerBuilder, UnsetReturnType as MatchByUnsetReturnType } from '../../src/match-by/index.js'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

type Event = { readonly type: 'a'; readonly n: number } | { readonly type: 'b'; readonly s: string }
type UserPattern = { readonly id: PrimitivePattern<string> }

const isUser: <TValue>(value: TValue) => value is GuardedValue<TValue, UserPattern> = isMatching({ id: P.string })

declare const candidate: { readonly id: string | number }
if (isUser(candidate) && isMatching({ id: P.string }, candidate)) {
  const _narrowed: GuardedValue<{ readonly id: string | number }, UserPattern> = candidate
  const _id: string = candidate.id
}

const _handler = match.handler<Event>()
type _handlerType = Expect<Equal<typeof _handler, SyncMatchHandlerBuilder<Event, Event, never, UnsetReturnType>>>

declare const event: Event
const _builder = match(event)
type _builderType = Expect<Equal<typeof _builder, SyncMatchBuilder<Event, Event, never, UnsetReturnType>>>

const _byHandler = matchBy.handler<Event>()('type')
type _byHandlerType = Expect<
  Equal<typeof _byHandler, SyncMatchByHandlerBuilder<Event, 'type', Event, never, UnsetReturnType>>
>

// `.returnType<unknown>()` is a real constraint, not the sentinel.
const _unknownReturn = match(event).returnType<unknown>()
type _unknownReturnType = Expect<Equal<typeof _unknownReturn, SyncMatchBuilder<Event, Event, never, unknown>>>

const _homogeneousMap = P.map(P.string, P.number)
type _homogeneousMapType = Expect<
  Equal<typeof _homogeneousMap, HomogeneousMapPattern<PrimitivePattern<string>, PrimitivePattern<number>>>
>

const _entryMap = P.map(['a', P.number])
type _entryMapType = Expect<
  Equal<typeof _entryMap, EntryMapPattern<readonly [readonly ['a', PrimitivePattern<number>]]>>
>

// `UnsetReturnType` is type-only: the root re-exports it with `export type`, so it has no runtime binding.
// @ts-expect-error UnsetReturnType cannot be used as a value
const _unsetValue = root.UnsetReturnType

// Each subpath re-exports the types its own results print, so subpath-only consumers can emit them.
type _assertionsGuardedValue = Expect<Equal<SubpathGuardedValue<string, 'a'>, GuardedValue<string, 'a'>>>
type _matchUnset = Expect<Equal<MatchUnsetReturnType, UnsetReturnType>>
type _matchByUnset = Expect<Equal<MatchByUnsetReturnType, UnsetReturnType>>
type _groupEntry = Expect<Equal<SubpathGroupEntry<readonly ['a'], () => 1>, GroupEntry<readonly ['a'], () => 1>>>
