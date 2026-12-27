/**
 * `tsconfig`: a tsconfig change may make type checking stricter, never weaker. When any
 * `tsconfig*.json` changed, every tsconfig is parsed twice with the TypeScript API, once with the
 * base texts and once with the current ones, over today's files. A file that some tsconfig checked
 * and none checks now is a finding, and so is a strictness flag weakened in an existing tsconfig
 * or weakened relative to `tsconfig.json` in a new tsconfig outside the sanctioned allow-list
 * (strict-family flags read through `strict` as TypeScript does).
 */
import path from 'node:path'
import ts from 'typescript'
import type { Finding } from './findings.js'

export const TSCONFIG_FILE = /(?:^|\/)tsconfig[^/]*\.json$/u

/** Flags where `true` checks more; strict-family flags default to `strict`. */
const STRICT_FAMILY = [
  'noImplicitAny',
  'strictNullChecks',
  'strictFunctionTypes',
  'strictBindCallApply',
  'strictPropertyInitialization',
  'strictBuiltinIteratorReturn',
  'noImplicitThis',
  'useUnknownInCatchVariables',
  'alwaysStrict',
]
const STRICTER_WHEN_TRUE = [
  'strict',
  'noUncheckedIndexedAccess',
  'exactOptionalPropertyTypes',
  'noImplicitReturns',
  'noFallthroughCasesInSwitch',
  'noImplicitOverride',
  'noPropertyAccessFromIndexSignature',
  'noUnusedLocals',
  'noUnusedParameters',
  'forceConsistentCasingInFileNames',
  'verbatimModuleSyntax',
  'isolatedModules',
  'noUncheckedSideEffectImports',
]
/** Flags where `true` checks less. */
const LOOSER_WHEN_TRUE = ['skipLibCheck', 'skipDefaultLibCheck', 'allowUnreachableCode', 'allowUnusedLabels', 'noCheck']

const BASELINE_TSCONFIG = 'tsconfig.json'

/**
 * Sanctioned looser tsconfigs documented in `.agents/standards.md`: each entry names the exact
 * flags that a new config at that repo-relative path may weaken relative to `tsconfig.json`.
 */
const SANCTIONED_LOOSER_TSCONFIGS: Readonly<Record<string, ReadonlySet<string>>> = {
  'tsconfig.type-tests.optional-loose.json': new Set(['exactOptionalPropertyTypes']),
}

export interface TsconfigCheckInput {
  readonly root: string
  /** Files changed since the base, deleted ones included. */
  readonly changed: readonly string[]
  /** Files in the working tree now. */
  readonly files: readonly string[]
  readonly before: (file: string) => Promise<string | undefined>
}

interface ParsedConfig {
  readonly options: ts.CompilerOptions
  readonly fileNames: readonly string[]
}

function parseConfig(root: string, file: string, texts: ReadonlyMap<string, string | undefined>) {
  const absolute = path.join(root, file)
  const readFile = (name: string) => {
    const relative = path.relative(root, name).split(path.sep).join('/')
    return texts.has(relative) ? texts.get(relative) : ts.sys.readFile(name)
  }
  const text = readFile(absolute)
  if (text === undefined) return undefined
  const json = ts.parseConfigFileTextToJson(absolute, text)
  const host: ts.ParseConfigHost = {
    useCaseSensitiveFileNames: ts.sys.useCaseSensitiveFileNames,
    readDirectory: (directory, extensions, excludes, includes, depth) =>
      ts.sys.readDirectory(directory, extensions, excludes, includes, depth),
    fileExists: (name) => readFile(name) !== undefined,
    readFile,
  }
  const parsed = ts.parseJsonConfigFileContent(json.config, host, path.dirname(absolute), undefined, absolute)
  const config: ParsedConfig = {
    options: parsed.options,
    fileNames: parsed.fileNames.map((name) => path.relative(root, name).split(path.sep).join('/')),
  }
  return config
}

function flag(options: ts.CompilerOptions, name: string) {
  const value: unknown = options[name]
  if (STRICT_FAMILY.includes(name)) return value === undefined ? options.strict === true : value === true
  return value === true
}

/** Flags of one tsconfig that check less in `after` than in `before`. */
function weakenedFlags(before: ParsedConfig, after: ParsedConfig) {
  return [
    ...[...STRICT_FAMILY, ...STRICTER_WHEN_TRUE]
      .filter((name) => flag(before.options, name) && !flag(after.options, name))
      .map((name) => ({ flag: name, reason: `${name} turned off` })),
    ...LOOSER_WHEN_TRUE.filter((name) => !flag(before.options, name) && flag(after.options, name)).map((name) => ({
      flag: name,
      reason: `${name} turned on`,
    })),
  ]
}

function uniqueWeakenedFlags(baselines: readonly ParsedConfig[], after: ParsedConfig) {
  const seen = new Set<string>()
  const result: { readonly flag: string; readonly reason: string }[] = []
  for (const base of baselines) {
    for (const entry of weakenedFlags(base, after)) {
      if (seen.has(entry.flag)) continue
      seen.add(entry.flag)
      result.push(entry)
    }
  }
  return result
}

function strictnessFindings(
  file: string,
  old: ParsedConfig | undefined,
  now: ParsedConfig | undefined,
  baselines: readonly ParsedConfig[],
) {
  if (now === undefined) return [] satisfies Finding[]
  if (old !== undefined) {
    return weakenedFlags(old, now).map(
      ({ reason }) =>
        ({
          file,
          id: 'tsconfig',
          message: `${reason}; a tsconfig change may only check more`,
        }) satisfies Finding,
    )
  }
  if (file === BASELINE_TSCONFIG || baselines.length === 0) return [] satisfies Finding[]
  const allowed = SANCTIONED_LOOSER_TSCONFIGS[file]
  return uniqueWeakenedFlags(baselines, now)
    .filter(({ flag: name }) => !allowed?.has(name))
    .map(
      ({ reason }) =>
        ({
          file,
          id: 'tsconfig',
          message: `${reason} relative to ${BASELINE_TSCONFIG}; a new tsconfig may only check as strictly or more`,
        }) satisfies Finding,
    )
}

function checkedFiles(configs: ReadonlyMap<string, ParsedConfig | undefined>) {
  return new Set([...configs.values()].flatMap((config) => config?.fileNames ?? []))
}

async function parseAll(input: TsconfigCheckInput, configs: readonly string[]) {
  const changedConfigs = input.changed.filter((file) => TSCONFIG_FILE.test(file))
  const baseTexts = new Map(
    await Promise.all(changedConfigs.map(async (file) => [file, await input.before(file)] as const)),
  )
  const before = new Map(configs.map((file) => [file, parseConfig(input.root, file, baseTexts)]))
  const after = new Map(configs.map((file) => [file, parseConfig(input.root, file, new Map())]))
  return { before, after }
}

export async function tsconfigFindings(input: TsconfigCheckInput) {
  const changedConfigs = input.changed.filter((file) => TSCONFIG_FILE.test(file)).sort()
  const location = changedConfigs[0]
  if (location === undefined) return []
  const configs = [...new Set([...input.files.filter((file) => TSCONFIG_FILE.test(file)), ...changedConfigs])]
    .filter((file) => !file.includes('node_modules/'))
    .sort()
  const { before, after } = await parseAll(input, configs)
  const present = new Set(input.files)
  const checkedNow = checkedFiles(after)
  const dropped = [...checkedFiles(before)].filter((file) => present.has(file) && !checkedNow.has(file)).sort()
  const findings: Finding[] = dropped.map((file) => ({
    file: location,
    id: 'tsconfig',
    message: `${file} is no longer type-checked by any tsconfig; a tsconfig change may only check more`,
  }))
  const baselines = [before.get(BASELINE_TSCONFIG), after.get(BASELINE_TSCONFIG)].filter(
    (config): config is ParsedConfig => config !== undefined,
  )
  for (const file of configs) {
    findings.push(...strictnessFindings(file, before.get(file), after.get(file), baselines))
  }
  return findings
}
