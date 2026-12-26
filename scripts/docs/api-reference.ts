/**
 * Keeps the reference pages in step with the package (#56). `docs/reference/api.md` has one `##`
 * section per entry point, headed by its specifier in backticks; the names it documents must be
 * exactly the names the built declarations export. `docs/reference/patterns.md` must list exactly the
 * members of `P`, each with the named `p*` export that is the same helper at runtime.
 */
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import ts from 'typescript'
import { distributionPaths } from './code-blocks.js'
import { isRecord } from '../script-utils.js'

export const API_REFERENCE = 'docs/reference/api.md'
export const PATTERNS_REFERENCE = 'docs/reference/patterns.md'
const PACKAGE_NAME = '@openwaggle/ts-match'
const ROOT_MODULE = 'dist/index.js'
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/u
const CODE_SPAN = /`([^`]+)`/gu
const SECTION_HEADING = /^## `([^`]+)`\s*$/u
const TABLE_SEPARATOR = /^\|\s*:?-{3,}/u
const ONLY_CODE_SPANS = /^(?:`[^`]+`(?:,\s*|\s*$))+$/u
const PATTERN_MEMBER = /^P\.([A-Za-z_$][\w$]*)/u
const LIST_ITEM_PREFIX = '- '
/** A table row split on `|` starts with the empty text before the first pipe. */
const FIRST_CELLS = { start: 1, end: 3 } as const

function codeSpans(text: string) {
  return [...text.matchAll(CODE_SPAN)].map((match) => match[1] ?? '')
}

function firstCell(row: string) {
  return row.split('|')[1]?.trim() ?? ''
}

/** Names a markdown section documents: code-span identifiers in table first cells and code-span-only list items. */
export function documentedNames(section: string) {
  const names = new Set<string>()
  for (const line of section.split('\n')) {
    const trimmed = line.trim()
    let candidates: string[] = []
    if (trimmed.startsWith('|') && !TABLE_SEPARATOR.test(trimmed)) candidates = codeSpans(firstCell(trimmed))
    else if (trimmed.startsWith(LIST_ITEM_PREFIX)) {
      const item = trimmed.slice(LIST_ITEM_PREFIX.length).trim()
      if (ONLY_CODE_SPANS.test(item)) candidates = codeSpans(item)
    }
    for (const candidate of candidates) if (IDENTIFIER.test(candidate)) names.add(candidate)
  }
  return names
}

/** The `## \`specifier\`` sections of the API reference, keyed by specifier, `###` subsections included. */
export function entryPointSections(markdown: string) {
  const sections = new Map<string, string>()
  let current: { specifier: string; lines: string[] } | undefined
  for (const line of markdown.split('\n')) {
    if (line.startsWith('## ')) {
      if (current !== undefined) sections.set(current.specifier, current.lines.join('\n'))
      const specifier = SECTION_HEADING.exec(line)?.[1]
      current = specifier?.startsWith(PACKAGE_NAME) === true ? { specifier, lines: [] } : undefined
      continue
    }
    current?.lines.push(line)
  }
  if (current !== undefined) sections.set(current.specifier, current.lines.join('\n'))
  return sections
}

/** Every name each entry point exports, read from the built declarations under `dist/`. */
export function exportedNames(paths: Readonly<Record<string, readonly string[]>>) {
  const files = Object.values(paths).flat()
  const program = ts.createProgram(files, { strict: true, skipLibCheck: true, noEmit: true })
  const checker = program.getTypeChecker()
  const names = new Map<string, readonly string[]>()
  for (const [specifier, [file]] of Object.entries(paths)) {
    const source = file === undefined ? undefined : program.getSourceFile(file)
    const symbol = source === undefined ? undefined : checker.getSymbolAtLocation(source)
    names.set(specifier, symbol === undefined ? [] : checker.getExportsOfModule(symbol).map((entry) => entry.name))
  }
  return names
}

/** Differences between what each entry point exports and what its reference section documents. */
export function apiReferenceDifferences(
  exported: ReadonlyMap<string, readonly string[]>,
  sections: ReadonlyMap<string, string>,
) {
  const problems: string[] = []
  for (const [specifier, names] of exported) {
    const section = sections.get(specifier)
    if (section === undefined) {
      problems.push(`${API_REFERENCE}: no "## \`${specifier}\`" section`)
      continue
    }
    const documented = documentedNames(section)
    const missing = names.filter((name) => !documented.has(name)).sort()
    const stale = [...documented].filter((name) => !names.includes(name)).sort()
    if (missing.length > 0) problems.push(`${API_REFERENCE}: ${specifier} does not document ${missing.join(', ')}`)
    if (stale.length > 0)
      problems.push(`${API_REFERENCE}: ${specifier} documents ${stale.join(', ')}, which it does not export`)
  }
  for (const specifier of sections.keys()) {
    if (!exported.has(specifier)) problems.push(`${API_REFERENCE}: "${specifier}" is not an entry point with types`)
  }
  return problems
}

/** `P` members and their named exports, read from the patterns reference table rows. */
export function documentedPatternHelpers(markdown: string) {
  const rows: { readonly member: string; readonly named: string }[] = []
  for (const line of markdown.split('\n')) {
    if (!line.trim().startsWith('|')) continue
    const [helper, named] = line
      .split('|')
      .slice(FIRST_CELLS.start, FIRST_CELLS.end)
      .map((cell) => codeSpans(cell)[0] ?? '')
    const member = PATTERN_MEMBER.exec(helper ?? '')?.[1]
    if (member !== undefined) rows.push({ member, named: named ?? '' })
  }
  return rows
}

/** Differences between the runtime `P` namespace and the patterns reference. */
export function patternReferenceDifferences(
  rootModule: Readonly<Record<string, unknown>>,
  rows: readonly { readonly member: string; readonly named: string }[],
) {
  const namespace = rootModule['P']
  if (!isRecord(namespace)) return [`${ROOT_MODULE} has no P namespace`]
  const problems: string[] = []
  const members = Object.keys(namespace)
  const documented = new Set(rows.map((row) => row.member))
  const missing = members.filter((member) => !documented.has(member))
  const stale = [...documented].filter((member) => !members.includes(member))
  if (missing.length > 0) problems.push(`${PATTERNS_REFERENCE}: missing ${missing.map((m) => `P.${m}`).join(', ')}`)
  if (stale.length > 0) problems.push(`${PATTERNS_REFERENCE}: lists ${stale.map((m) => `P.${m}`).join(', ')}, not in P`)
  for (const { member, named } of rows) {
    if (!members.includes(member)) continue
    if (named === '' || rootModule[named] !== namespace[member]) {
      problems.push(`${PATTERNS_REFERENCE}: P.${member} is not the same helper as ${named || '(no named export)'}`)
    }
  }
  return problems
}

/** Both reference checks against the built package; run `bun run build` first. */
export async function referenceProblems(root: string) {
  const paths = distributionPaths(root)
  const missingBuild = [...Object.values(paths).flat(), path.join(root, ROOT_MODULE)].find((file) => !existsSync(file))
  if (missingBuild !== undefined)
    return [`${path.relative(root, missingBuild)} is missing; run \`bun run build\` first`]
  const read = (file: string) => readFileSync(path.join(root, file), 'utf8')
  const rootModule: unknown = await import(pathToFileURL(path.join(root, ROOT_MODULE)).href)
  return [
    ...apiReferenceDifferences(exportedNames(paths), entryPointSections(read(API_REFERENCE))),
    ...(isRecord(rootModule)
      ? patternReferenceDifferences(rootModule, documentedPatternHelpers(read(PATTERNS_REFERENCE)))
      : [`${ROOT_MODULE} did not load as a module`]),
  ]
}
