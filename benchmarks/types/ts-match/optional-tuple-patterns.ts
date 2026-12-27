import { match, P } from '@openwaggle/ts-match'

declare const pair: readonly [string, number?]

export const pairLabel: string = match(pair)
  .with([P.string], ([name]) => name)
  .with([P.string, P.number], ([name, count]) => `${name}:${String(count)}`)
  .exhaustive()

declare const triple: [string, number?, boolean?]

export const tripleLabel: string = match(triple)
  .with([P.string, P.rest(P.union(P.number, P.boolean))], ([name]) => name)
  .exhaustive()

export const selectedCount: number = match(pair)
  .with([P.string, P.select()], (count) => count)
  .otherwise(() => 0)

type TreeTuple = [string, TreeTuple?]
declare const tree: TreeTuple

export const treeRoot: string = match(tree)
  .with([P.string], ([name]) => name)
  .with([P.string, P._], ([name]) => name)
  .exhaustive()
