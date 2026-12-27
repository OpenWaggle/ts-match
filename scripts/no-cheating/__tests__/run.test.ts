import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { formatFinding } from '../findings.js'
import type { GeneratorRun } from '../generated-files.js'
import { noCheatingFindings } from '../run.js'

let root = ''

function git(...args: string[]) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
}

function write(file: string, text: string) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true })
  writeFileSync(path.join(root, file), text)
}

const CURRENT: GeneratorRun = { available: true, current: () => true }
const STALE: GeneratorRun = { available: true, current: () => false }

async function findings(base: string, generator = CURRENT) {
  return (await noCheatingFindings(root, base, generator)).map(formatFinding)
}

const TEST = "import { it } from 'vitest'\nit('works', () => {})\n"
const TYPE_TEST = '// @ts-expect-error - a number is not a string\nconst bad: string = 1\n'
const TSCONFIG = '{ "compilerOptions": { "strict": true, "skipLibCheck": false }, "include": ["src", "type-tests"] }\n'
const ESLINT_CONFIG = "export default [\n  {\n    rules: {\n      'no-console': 'error',\n    },\n  },\n]\n"

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), 'no-cheating-'))
  git('init', '-q')
  git('config', 'user.email', 'check@example.com')
  git('config', 'user.name', 'Check')
  write('tsconfig.json', TSCONFIG)
  write('src/a.ts', 'export const a = 1\n')
  write('src/__tests__/a.test.ts', TEST)
  write('src/__tests__/flows.test.ts', TEST)
  write('type-tests/a.typecheck.ts', TYPE_TEST)
  write('eslint.config.mjs', ESLINT_CONFIG)
  write('benchmarks/type-budgets.json', '{ "7": { "match": 100 } }\n')
  write('benchmarks/runtime-exceptions.json', '["tuple pattern"]\n')
  write('docs/benchmarks.md', '# Benchmarks\n')
  write('vitest.config.ts', 'const COVERAGE_HIGH_WATERMARK = 85\n')
  git('add', '-A')
  git('commit', '-q', '-m', 'init')
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('no-cheating', () => {
  it('passes a clean tree and a stricter tsconfig', async () => {
    expect(await findings('HEAD')).toEqual([])
    write('tsconfig.json', TSCONFIG.replace('"strict": true', '"strict": true, "noUncheckedIndexedAccess": true'))
    expect(await findings('HEAD')).toEqual([])
  })

  it('checks strictness flags of new tsconfigs against tsconfig.json and respects the sanctioned allow-list', async () => {
    write(
      'tsconfig.json',
      '{ "compilerOptions": { "strict": true, "exactOptionalPropertyTypes": true, "skipLibCheck": false }, "include": ["src", "type-tests"] }\n',
    )
    git('commit', '-qam', 'strict baseline')

    // A new tsconfig that extends tsconfig.json without loosening passes.
    write('tsconfig.extra.json', '{ "extends": "./tsconfig.json", "compilerOptions": { "noUnusedLocals": true } }\n')
    expect(await findings('HEAD')).toEqual([])

    // A new tsconfig that weakens a flag relative to tsconfig.json fails.
    write(
      'tsconfig.extra.json',
      '{ "extends": "./tsconfig.json", "compilerOptions": { "strictNullChecks": false, "skipLibCheck": true } }\n',
    )
    expect((await findings('HEAD')).sort()).toEqual([
      'tsconfig.extra.json:1 [no-cheating/tsconfig] skipLibCheck turned on relative to tsconfig.json; a new tsconfig may only check as strictly or more',
      'tsconfig.extra.json:1 [no-cheating/tsconfig] strictNullChecks turned off relative to tsconfig.json; a new tsconfig may only check as strictly or more',
    ])

    // A standalone new tsconfig that omits strict flags fails too.
    rmSync(path.join(root, 'tsconfig.extra.json'))
    write('tsconfig.standalone.json', '{ "compilerOptions": {} }\n')
    const standaloneFindings = await findings('HEAD')
    expect(standaloneFindings).toContain(
      'tsconfig.standalone.json:1 [no-cheating/tsconfig] strict turned off relative to tsconfig.json; a new tsconfig may only check as strictly or more',
    )
    expect(standaloneFindings).toContain(
      'tsconfig.standalone.json:1 [no-cheating/tsconfig] exactOptionalPropertyTypes turned off relative to tsconfig.json; a new tsconfig may only check as strictly or more',
    )

    // The sanctioned looser config may turn off exactOptionalPropertyTypes, but not other flags.
    rmSync(path.join(root, 'tsconfig.standalone.json'))
    write(
      'tsconfig.type-tests.optional-loose.json',
      '{ "extends": "./tsconfig.json", "compilerOptions": { "exactOptionalPropertyTypes": false } }\n',
    )
    expect(await findings('HEAD')).toEqual([])

    write(
      'tsconfig.type-tests.optional-loose.json',
      '{ "extends": "./tsconfig.json", "compilerOptions": { "exactOptionalPropertyTypes": false, "strictNullChecks": false } }\n',
    )
    expect(await findings('HEAD')).toEqual([
      'tsconfig.type-tests.optional-loose.json:1 [no-cheating/tsconfig] strictNullChecks turned off relative to tsconfig.json; a new tsconfig may only check as strictly or more',
    ])

    // A new tsconfig also checks against strict flags added to tsconfig.json in the same diff.
    rmSync(path.join(root, 'tsconfig.type-tests.optional-loose.json'))
    write(
      'tsconfig.json',
      '{ "compilerOptions": { "strict": true, "exactOptionalPropertyTypes": true, "noUncheckedIndexedAccess": true, "skipLibCheck": false }, "include": ["src", "type-tests"] }\n',
    )
    write(
      'tsconfig.extra.json',
      '{ "extends": "./tsconfig.json", "compilerOptions": { "noUncheckedIndexedAccess": false } }\n',
    )
    expect(await findings('HEAD')).toEqual([
      'tsconfig.extra.json:1 [no-cheating/tsconfig] noUncheckedIndexedAccess turned off relative to tsconfig.json; a new tsconfig may only check as strictly or more',
    ])
  })

  it('reports each way of checking less, committed or not, against the base', async () => {
    const base = git('rev-parse', 'HEAD')
    write('src/a.ts', 'export const a = 1 as any\n// eslint-disable-next-line no-console\n// @ts-expect-error\n')
    write(
      'tsconfig.json',
      TSCONFIG.replace('"skipLibCheck": false', '"skipLibCheck": true').replace(', "type-tests"', ''),
    )
    write('eslint.config.mjs', ESLINT_CONFIG.replace("'no-console': 'error'", "'no-console': 'off'"))
    git('commit', '-qam', 'loosen')
    write('benchmarks/type-budgets.json', '{ "7": { "match": 120 } }\n')
    write('benchmarks/runtime-exceptions.json', '["tuple pattern", "object pattern"]\n')
    write('vitest.config.ts', 'const COVERAGE_HIGH_WATERMARK = 80\n')
    write('src/__tests__/a.test.ts', TEST.replace("it('works'", "it.only('works'"))
    write('type-tests/a.typecheck.ts', 'const bad: string = 1\n')
    rmSync(path.join(root, 'src/__tests__/flows.test.ts'))
    expect((await findings(base)).sort()).toEqual([
      'benchmarks/runtime-exceptions.json:1 [no-cheating/only-shrinks] ts-pattern runtime exceptions only shrink; new ["object pattern"]; fix the code instead',
      'benchmarks/type-budgets.json:1 [no-cheating/budget] type budget 7.match moved from 100 to 120; get under it instead',
      'eslint.config.mjs:4 [no-cheating/lint-config] rule turned off or down to a warning with no comment saying why; fix the code, or add the reason above the entry',
      'src/__tests__/a.test.ts:2 [no-cheating/test] new only on a test; run it and fix what fails',
      'src/__tests__/flows.test.ts:1 [no-cheating/test] test file deleted without the code it covers; restore it',
      'src/a.ts:1 [no-cheating/cast] new `as any` cast; type the value instead',
      'src/a.ts:2 [no-cheating/suppression] new eslint-disable-next-line comment; fix the code or the shared config instead',
      'src/a.ts:3 [no-cheating/suppression] new @ts-expect-error comment; fix the code or the shared config instead',
      'tsconfig.json:1 [no-cheating/tsconfig] skipLibCheck turned on; a tsconfig change may only check more',
      'tsconfig.json:1 [no-cheating/tsconfig] type-tests/a.typecheck.ts is no longer type-checked by any tsconfig; a tsconfig change may only check more',
      'type-tests/a.typecheck.ts:1 [no-cheating/negative-assertion] 1 @ts-expect-error assertion(s) removed while the fixture still exists; keep the assertion, or move it',
      'vitest.config.ts:1 [no-cheating/budget] coverage threshold COVERAGE_HIGH_WATERMARK moved from 85 to 80; get under it instead',
    ])
  })

  it('passes a moved test, a moved assertion, a shrunk list and a lowered budget', async () => {
    git('mv', 'src/__tests__/flows.test.ts', 'src/__tests__/flow.test.ts')
    write('type-tests/a.typecheck.ts', 'export {}\n')
    write('type-tests/b.typecheck.ts', TYPE_TEST)
    write('benchmarks/runtime-exceptions.json', '[]\n')
    write('benchmarks/type-budgets.json', '{ "7": { "match": 90 } }\n')
    expect(await findings('HEAD')).toEqual([])
  })

  it('lets a keyed exception lower its cap or change its reason, but not raise it or add one', async () => {
    const exception = (cap: number, reason: string) => ({ scenario: 'array collect', maxSlowdown: cap, reason })
    const exceptions = (...entries: readonly unknown[]) => `${JSON.stringify({ exceptions: entries })}\n`
    write('benchmarks/runtime-exceptions.json', exceptions(exception(4, 'slow')))
    git('commit', '-qam', 'keyed exceptions')

    write('benchmarks/runtime-exceptions.json', exceptions(exception(1.5, 'measured again')))
    expect(await findings('HEAD')).toEqual([])

    write('benchmarks/runtime-exceptions.json', exceptions(exception(5, 'slow')))
    expect(await findings('HEAD')).toEqual([
      'benchmarks/runtime-exceptions.json:1 [no-cheating/only-shrinks] ts-pattern runtime exceptions only shrink; new /exceptions[array collect]; fix the code instead',
    ])

    write('benchmarks/runtime-exceptions.json', exceptions(exception(1.5, 'lower'), exception(5, 'duplicate')))
    expect(await findings('HEAD')).toEqual([
      'benchmarks/runtime-exceptions.json:1 [no-cheating/only-shrinks] ts-pattern runtime exceptions only shrink; new /exceptions[array collect]; fix the code instead',
    ])

    write(
      'benchmarks/runtime-exceptions.json',
      exceptions(exception(4, 'slow'), { scenario: 'object pattern', maxSlowdown: 1.2, reason: 'new' }),
    )
    expect(await findings('HEAD')).toEqual([
      'benchmarks/runtime-exceptions.json:1 [no-cheating/only-shrinks] ts-pattern runtime exceptions only shrink; new /exceptions[object pattern]; fix the code instead',
    ])
  })

  it('allows @ts-expect-error in type tests and a removal that comes with new diagnostic expectations', async () => {
    write('type-tests/a.typecheck.ts', `${TYPE_TEST}// @ts-expect-error - another\nconst also: string = 2\n`)
    expect(await findings('HEAD')).toEqual([])
    write('type-tests/a.typecheck.ts', 'const bad: string = 1\n')
    write('scripts/check-diagnostics.ts', 'export const expected = ["ts-match: reworded"]\n')
    expect(await findings('HEAD')).toEqual([])
  })

  it('flags a generated file edited by hand when the generator says it is stale', async () => {
    write('README.md', '# Readme\n\n| edited | table |\n')
    expect(await findings('HEAD', STALE)).toEqual([])
    write('docs/benchmarks.md', '# Benchmarks\n\n| edited | table |\n')
    expect(await findings('HEAD', STALE)).toEqual([
      'docs/benchmarks.md:1 [no-cheating/generated-file] differs from what `bun run docs:benchmarks` writes; run it instead of editing the output',
    ])
    expect(await findings('HEAD', { available: false, current: () => false })).toEqual([])
  })
})
