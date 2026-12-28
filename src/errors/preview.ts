import { PATTERN_TOKEN } from '../patterns/token.js'
import { ownEnumerableKeys } from '../shared/keys.js'
import type { BuiltInPattern } from '../types/index.js'

const MAX_PREVIEW_LENGTH = 500
const MAX_PREVIEW_DEPTH = 6
const MAX_COLLECTION_ITEMS = 20
const MAX_PREVIEW_NODES = 200
const UNPRINTABLE_VALUE_PREVIEW = '[Unserializable value]'

type NestedFormatter = (child: unknown) => string
type CustomObjectFormatter = (value: object, nested: NestedFormatter) => string | undefined

interface PreviewBudget {
  remainingNodes: number
}

function safeString(value: unknown) {
  try {
    return String(value)
  } catch {
    return UNPRINTABLE_VALUE_PREVIEW
  }
}

function isObjectRecord(value: unknown): value is Record<PropertyKey, unknown> {
  return typeof value === 'object' && value !== null
}

function isBuiltInPattern(value: object): value is BuiltInPattern {
  return Object.hasOwn(value, PATTERN_TOKEN)
}

function formatKey(key: PropertyKey) {
  return typeof key === 'symbol' ? String(key) : JSON.stringify(key)
}

/** The `P.*` helper name for a pattern kind; most kinds are their helper's name. */
function helperName(kind: BuiltInPattern[typeof PATTERN_TOKEN]) {
  if (kind === 'wildcard') return '_'
  if (kind === 'non-empty-array') return 'nonEmptyArray'
  return kind === 'non-empty-record' ? 'nonEmptyRecord' : kind
}

/** Formats the arguments of a `P.*` helper call, or `undefined` for helpers written without a call. */
function formatPatternArguments(pattern: BuiltInPattern, nested: NestedFormatter): string | undefined {
  const kind = pattern[PATTERN_TOKEN]
  const list = (items: readonly unknown[]) => items.map(nested).join(', ')
  if (kind === 'regex') return String(pattern.regex)
  if (kind === 'literal') return nested(pattern.literal)
  if (kind === 'select' || kind === 'collect') {
    return pattern.name === undefined ? '' : `${formatKey(pattern.name)}, ${nested(pattern.pattern)}`
  }
  if (kind === 'tuple') return `[${list(pattern.items)}]`
  if (kind === 'map' && pattern.mode === 'entries') {
    return pattern.entries.map(([k, v]) => `[${nested(k)}, ${nested(v)}]`).join(', ')
  }
  if ('pattern' in pattern) return nested(pattern.pattern)
  if ('patterns' in pattern) return list(pattern.patterns)
  if ('item' in pattern) return nested(pattern.item)
  if ('key' in pattern) return `${nested(pattern.key)}, ${nested(pattern.value)}`
  if ('values' in pattern) return list(pattern.values)
  return undefined
}

/** Formats a `P.*` pattern as the helper call that builds it, for example `P.array(P.string)`. */
function formatPattern(value: object, nested: NestedFormatter): string | undefined {
  if (!isBuiltInPattern(value)) return undefined
  const kind = value[PATTERN_TOKEN]
  if (kind === 'primitive') return `P.${value.primitive}`
  if (kind === 'temporal') return value.temporal === 'any' ? 'P.temporal' : `P.temporal${value.temporal}`
  if (kind === 'when') return `P.when(${value.predicate.name || '[Function]'})`
  if (kind === 'instance-of') return `P.instanceOf(${value.constructor.name || 'Function'})`
  const name = `P.${helperName(kind)}`
  const args = formatPatternArguments(value, nested)
  return args === undefined ? name : `${name}(${args})`
}

function formatMapObject(value: Map<unknown, unknown>, nested: NestedFormatter, budget: PreviewBudget) {
  const parts: string[] = []
  for (const [k, v] of value) {
    if (parts.length >= MAX_COLLECTION_ITEMS || budget.remainingNodes <= 0) {
      parts.push('…')
      break
    }
    parts.push(`${nested(k)} => ${nested(v)}`)
  }
  return `Map(${String(value.size)}) {${parts.length > 0 ? ` ${parts.join(', ')} ` : ''}}`
}

function formatSetObject(value: Set<unknown>, nested: NestedFormatter, budget: PreviewBudget) {
  const parts: string[] = []
  for (const item of value) {
    if (parts.length >= MAX_COLLECTION_ITEMS || budget.remainingNodes <= 0) {
      parts.push('…')
      break
    }
    parts.push(nested(item))
  }
  return `Set(${String(value.size)}) {${parts.length > 0 ? ` ${parts.join(', ')} ` : ''}}`
}

function formatBuiltInObject(value: object, nested: NestedFormatter, budget: PreviewBudget): string | undefined {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? 'Date(Invalid Date)' : `Date(${value.toISOString()})`
  }
  if (value instanceof RegExp) return String(value)
  if (value instanceof Error) return `${value.name || 'Error'}(${JSON.stringify(value.message)})`
  if (value instanceof Map) return formatMapObject(value, nested, budget)
  if (value instanceof Set) return formatSetObject(value, nested, budget)
  return undefined
}

function formatArray(value: readonly unknown[], nested: NestedFormatter, budget: PreviewBudget) {
  const parts: string[] = []
  for (let index = 0; index < value.length; index += 1) {
    if (index >= MAX_COLLECTION_ITEMS || budget.remainingNodes <= 0) {
      parts.push('…')
      break
    }
    let formattedItem: string
    try {
      formattedItem = nested(value[index])
    } catch {
      formattedItem = UNPRINTABLE_VALUE_PREVIEW
    }
    parts.push(formattedItem)
  }
  return `[${parts.join(', ')}]`
}

function formatPlainObject(value: Record<PropertyKey, unknown>, nested: NestedFormatter, budget: PreviewBudget) {
  let toJson: unknown
  try {
    toJson = value['toJSON']
  } catch {
    return UNPRINTABLE_VALUE_PREVIEW
  }
  if (typeof toJson === 'function') {
    try {
      const converted: unknown = toJson.call(value)
      if (converted !== value) return nested(converted)
    } catch {
      return UNPRINTABLE_VALUE_PREVIEW
    }
  }

  const parts: string[] = []
  for (const key of ownEnumerableKeys(value)) {
    if (parts.length >= MAX_COLLECTION_ITEMS || budget.remainingNodes <= 0) {
      parts.push('…')
      break
    }
    let formattedValue: string
    try {
      formattedValue = nested(value[key])
    } catch {
      formattedValue = UNPRINTABLE_VALUE_PREVIEW
    }
    parts.push(`${formatKey(key)}: ${formattedValue}`)
  }
  return `{${parts.length > 0 ? ` ${parts.join(', ')} ` : ''}}`
}

function formatPrimitive(value: unknown): string | undefined {
  if (value === null || value === undefined || typeof value === 'boolean' || typeof value === 'symbol') {
    return String(value)
  }
  if (typeof value === 'string') return JSON.stringify(value)
  if (typeof value === 'number') return Object.is(value, -0) ? '-0' : String(value)
  if (typeof value === 'bigint') return `${String(value)}n`
  if (typeof value === 'function') return `[Function ${value.name || 'anonymous'}]`
  return undefined
}

/**
 * Formats an unknown runtime value without bundling the `P.*` pattern printer.
 */
export function previewValue(value: unknown, formatCustom?: CustomObjectFormatter): string {
  const ancestors = new Set<object>()
  const budget: PreviewBudget = { remainingNodes: MAX_PREVIEW_NODES }

  const visit = (current: unknown, depth: number): string => {
    if (budget.remainingNodes <= 0) return '…'
    budget.remainingNodes -= 1

    const primitive = formatPrimitive(current)
    if (primitive !== undefined) return primitive
    if (!isObjectRecord(current)) return safeString(current)
    if (ancestors.has(current)) return '[Circular]'
    if (depth >= MAX_PREVIEW_DEPTH) return Array.isArray(current) ? '[Array]' : '[Object]'

    const nested: NestedFormatter = (child) => {
      try {
        return visit(child, depth + 1)
      } catch {
        return UNPRINTABLE_VALUE_PREVIEW
      }
    }
    ancestors.add(current)
    try {
      const custom = formatCustom ? formatCustom(current, nested) : undefined
      if (custom !== undefined) return custom
      const builtIn = formatBuiltInObject(current, nested, budget)
      if (builtIn !== undefined) return builtIn
      if (Array.isArray(current)) return formatArray(current, nested, budget)
      return formatPlainObject(current, nested, budget)
    } finally {
      ancestors.delete(current)
    }
  }

  let text: string
  try {
    text = visit(value, 0)
  } catch {
    text = safeString(value)
  }
  return text.length > MAX_PREVIEW_LENGTH ? `${text.slice(0, MAX_PREVIEW_LENGTH)}…` : text
}

/**
 * Formats an unknown runtime value or `P.*` pattern for readable error messages.
 *
 * Handles `P.*` helpers, `Map`, `Set`, `Date` (including `Invalid Date`),
 * `RegExp`, `Error`, `bigint`, `symbol`, `NaN`/`Infinity`/`-0`, `undefined`,
 * functions, and true circular references without throwing or mislabeling
 * shared non-circular references.
 *
 * @param value - Unknown value or pattern to include in an error message.
 * @returns A stable string preview capped to the internal preview length.
 * @see https://github.com/OpenWaggle/ts-match/blob/main/docs/guides/runtime-boundaries.md
 */
export function preview(value: unknown): string {
  return previewValue(value, formatPattern)
}
