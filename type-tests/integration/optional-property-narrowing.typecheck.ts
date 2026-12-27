import { assertMatching, isMatching, match, matchBy, P } from '../../src/index.js'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

// Issue #50: a pattern on an optional property needs the key present, so it makes the property required.

type Geo = { lat: number; lng?: number }
type Place = { readonly id: string; geo?: Geo; readonly label?: string }

declare const place: Place
declare function takesPlace(value: Place): void

const _matchNested = match(place)
  .with({ geo: { lat: P.number } }, (value) => {
    type _value = Expect<Equal<typeof value, { readonly id: string; geo: Geo; readonly label?: string }>>
    takesPlace(value)
    return value.geo.lat
  })
  .otherwise(() => 0)
type _matchNestedReturn = Expect<Equal<typeof _matchNested, number>>

const _matchPrimitive = match(place)
  .with({ label: P.string }, (value) => {
    type _value = Expect<Equal<typeof value, { readonly id: string; geo?: Geo; readonly label: string }>>
    return value.label.length
  })
  .otherwise(() => 0)
type _matchPrimitiveReturn = Expect<Equal<typeof _matchPrimitive, number>>

const _matchOptionalPattern = match(place)
  .with({ geo: P.optional({ lat: P.number }) }, (value) => {
    type _value = Expect<Equal<typeof value, { readonly id: string; geo?: Geo; readonly label?: string }>>
    // @ts-expect-error P.optional(...) leaves the property optional
    return value.geo.lat
  })
  .otherwise(() => 0)
void _matchOptionalPattern

const _matchWildcard = match(place)
  .with({ geo: P._ }, (value) => {
    type _value = Expect<Equal<typeof value, Place>>
    takesPlace(value)
    return 1
  })
  .otherwise(() => 0)
void _matchWildcard

type Deep = { outer?: { inner?: { value: number } } }
declare const deep: Deep

const _matchDeep = match(deep)
  .with({ outer: { inner: { value: P.number } } }, (value) => {
    type _value = Expect<Equal<typeof value, { outer: { inner: { value: number } } }>>
    return value.outer.inner.value
  })
  .otherwise(() => 0)
type _matchDeepReturn = Expect<Equal<typeof _matchDeep, number>>

type Event = { type: 'move'; geo?: Geo } | { type: 'stop' }
declare const event: Event

const _matchUnion = match(event)
  .with({ type: 'move', geo: { lat: P.number } }, (value) => {
    type _value = Expect<Equal<typeof value, { type: 'move'; geo: Geo }>>
    return value.geo.lat
  })
  .otherwise(() => 0)
type _matchUnionReturn = Expect<Equal<typeof _matchUnion, number>>

const _matchExact = match(place)
  .with(P.exact({ id: P.string, geo: { lat: P.number, lng: P.number }, label: P.optional(P.string) }), (value) => {
    type _value = Expect<
      Equal<typeof value, { readonly id: string; geo: { lat: number; lng: number }; readonly label?: string }>
    >
    return value.geo.lat
  })
  .otherwise(() => 0)
type _matchExactReturn = Expect<Equal<typeof _matchExact, number>>

const _matchSelect = match(place)
  .with({ geo: P.select('geo', { lat: P.number }) }, ({ geo }) => {
    type _geo = Expect<Equal<typeof geo, Geo>>
    return geo.lat
  })
  .otherwise(() => 0)
type _matchSelectReturn = Expect<Equal<typeof _matchSelect, number>>

type Tracked = { id: string; geo?: { kind: 'gps' | 'ip'; lat: number } | null }
declare const tracked: Tracked

const _matchByDotPath = matchBy(tracked, 'geo.kind')
  .with('gps', (value) => {
    type _value = Expect<Equal<typeof value, { id: string; geo: { lat: number; kind: 'gps' } }>>
    return value.geo.lat
  })
  .otherwise(() => 0)
type _matchByDotPathReturn = Expect<Equal<typeof _matchByDotPath, number>>

const _matchByTuplePath = matchBy(tracked, ['geo', 'kind'])
  .with('ip', (value) => {
    type _value = Expect<Equal<typeof value, { id: string; geo: { lat: number; kind: 'ip' } }>>
    return value.geo.lat
  })
  .otherwise(() => 0)
type _matchByTuplePathReturn = Expect<Equal<typeof _matchByTuplePath, number>>

type ReadonlyTracked = { id: string; readonly geo?: { readonly kind: 'gps' | 'ip'; lat: number } }
declare const readonlyTracked: ReadonlyTracked

const _matchByReadonlyDotPath = matchBy(readonlyTracked, 'geo.kind')
  .with('gps', (value) => {
    type _value = Expect<Equal<typeof value, { id: string; readonly geo: { lat: number; readonly kind: 'gps' } }>>
    return value.geo.lat
  })
  .otherwise(() => 0)
type _matchByReadonlyDotPathReturn = Expect<Equal<typeof _matchByReadonlyDotPath, number>>

const _matchByReadonlyTuplePath = matchBy(readonlyTracked, ['geo', 'kind'])
  .with('ip', (value) => {
    type _value = Expect<Equal<typeof value, { id: string; readonly geo: { lat: number; readonly kind: 'ip' } }>>
    return value.geo.lat
  })
  .otherwise(() => 0)
type _matchByReadonlyTuplePathReturn = Expect<Equal<typeof _matchByReadonlyTuplePath, number>>

type Sensor = { id: string; readonly geo?: { kind?: 'gps' | 'ip'; lat: number } }
declare const sensor: Sensor
declare function takesSensor(value: Sensor): void

const _matchByUndefinedTag = matchBy(sensor, 'geo.kind')
  .with(undefined, (value) => {
    // An absent `geo` or `kind` reads as `undefined`, so both stay optional and the value stays a Sensor.
    type _value = Expect<Equal<typeof value, { id: string; readonly geo?: { lat: number; kind?: never } }>>
    takesSensor(value)
    return value.id
  })
  .otherwise(() => '')
type _matchByUndefinedTagReturn = Expect<Equal<typeof _matchByUndefinedTag, string>>

const _matchByTupleUndefinedTag = matchBy(sensor, ['geo', 'kind'])
  .with(undefined, (value) => {
    type _value = Expect<Equal<typeof value, { id: string; readonly geo?: { lat: number; kind?: never } }>>
    takesSensor(value)
    return value.id
  })
  .otherwise(() => '')
type _matchByTupleUndefinedTagReturn = Expect<Equal<typeof _matchByTupleUndefinedTag, string>>

type Basket = { items?: string[] }
declare const basket: Basket

const _matchArrayProperty = match(basket)
  .with({ items: [P.string] }, (value) => {
    type _value = Expect<Equal<typeof value, { items: [string] }>>
    return value.items[0].length
  })
  .otherwise(() => 0)
type _matchArrayPropertyReturn = Expect<Equal<typeof _matchArrayProperty, number>>

declare const names: readonly string[]

// An object pattern on an array input keeps the array type.
const _matchArrayInput = match(names)
  .with({ length: 0 }, (value) => {
    type _value = Expect<Equal<typeof value, readonly string[]>>
    return value.length
  })
  .otherwise(() => -1)
type _matchArrayInputReturn = Expect<Equal<typeof _matchArrayInput, number>>

if (isMatching({ geo: { lat: P.number } }, place)) {
  const lat: number = place.geo.lat
  void lat
}

const isLocated = isMatching({ geo: { lat: P.number } })
if (isLocated(place)) {
  const lat: number = place.geo.lat
  void lat
}

export function assertLocated(value: Place): number {
  assertMatching({ geo: { lat: P.number } }, value)
  return value.geo.lat
}
