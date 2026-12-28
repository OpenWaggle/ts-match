import { match, matcher, matchAsync, P } from '../../index.js'

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
type Expect<T extends true> = T

// The handler parameter is `NoInfer<HandlerInput<...>>` (issue #51). These cases pin
// that the wrapper keeps what a handler sees and what an annotation may claim.

type Shape =
  | { readonly kind: 'circle'; readonly radius: number }
  | { readonly kind: 'square'; readonly side: number }
  | { readonly kind: 'label'; readonly text: string }
type Circle = Extract<Shape, { readonly kind: 'circle' }>
type Square = Extract<Shape, { readonly kind: 'square' }>

declare const shape: Shape

const _narrowed = match(shape)
  .with({ kind: 'circle' }, (value) => {
    type _Value = Expect<Equal<typeof value, Circle>>
    return value.radius
  })
  .with({ kind: 'square' }, { kind: 'label' }, (value) => {
    type _Value = Expect<Equal<typeof value, Square | Extract<Shape, { readonly kind: 'label' }>>>
    return value.kind.length
  })
  .exhaustive()

type _NarrowedResult = Expect<Equal<typeof _narrowed, number>>

const _selected = match(shape)
  .with({ kind: 'circle', radius: P.select() }, (radius) => {
    type _Radius = Expect<Equal<typeof radius, number>>
    return radius
  })
  .otherwise(() => 0)

// An annotation as wide as the input is accepted and does not change what the branch covers.
const _wideAnnotation = match(shape)
  .with({ kind: 'circle' }, (value: Shape) => value.kind)
  .with({ kind: 'square' }, (value: Shape) => value.kind)
  .with({ kind: 'label' }, (value: Shape) => value.kind)
  .exhaustive()

const wideCircleOnly = match(shape).with({ kind: 'circle' }, (value: Shape) => value.kind)
// @ts-expect-error the annotation does not cover 'square' or 'label'
wideCircleOnly.exhaustive()

// An annotation for another member is still rejected.
match(shape)
  // @ts-expect-error the handler receives a circle, not a square
  .with({ kind: 'circle' }, (value: Square) => value.side)
  .otherwise(() => 0)

match(shape)
  // @ts-expect-error the handler receives a square or a label, not a circle
  .with({ kind: 'square' }, { kind: 'label' }, (value: Circle) => value.radius)
  .otherwise(() => 0)

matchAsync(Promise.resolve(shape))
  // @ts-expect-error the promise handler receives a circle, not a square
  .with({ kind: 'circle' }, (value: Square) => value.side)
  .otherwise(() => 0)

matcher<Shape>()
  // @ts-expect-error the compiled handler receives a circle, not a square
  .with({ kind: 'circle' }, (value: Square) => value.side)
  .otherwise(() => 0)
