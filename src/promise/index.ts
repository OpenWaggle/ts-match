import type { MatchPromiseResult } from '../types/index.js'

export type PromiseTerminalHandler = (value: unknown) => unknown
export type PromiseTerminalHandlerAssertion = (value: unknown, label: string) => asserts value is PromiseTerminalHandler

/** Converts a promise-producing operation into a resolved discriminated safe result. */
export async function safeResult(operation: () => Promise<unknown>): Promise<MatchPromiseResult<unknown>> {
  try {
    return { ok: true, value: await operation() }
  } catch (error) {
    return { ok: false, error }
  }
}

/** Resolves a maybe-promise input before evaluating a promise matcher fallback terminal. */
export function evaluatePromiseOtherwise(
  input: unknown,
  handler: unknown,
  assertHandler: PromiseTerminalHandlerAssertion,
  handlerLabel: string,
  evaluate: (value: unknown, fallback: PromiseTerminalHandler) => unknown,
): Promise<unknown> {
  return evaluatePromiseExhaustive(input, (value) => {
    assertHandler(handler, handlerLabel)
    return evaluate(value, handler)
  })
}

/** Resolves a maybe-promise input before evaluating an exhaustive promise matcher terminal. */
export async function evaluatePromiseExhaustive(
  input: unknown,
  evaluate: (value: unknown) => unknown,
): Promise<unknown> {
  // Awaiting the handler's promise settles this one with its value. Returning that promise
  // instead would make this one adopt it, which takes two more microtask turns.
  return await evaluate(await input)
}
