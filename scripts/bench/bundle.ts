import { assertMatching, P } from 'ts-match-stable'
import { evaluateCeilings, validateBudgetReasons, type CeilingMeasurement } from './budgets.js'
import { measureBundles, type BundleMeasurement, type BundleSizes } from './bundle-measure.js'
import { exitWithFailures, flagValue, hasFlag, readJsonFile } from './cli.js'
import { CLI_ARGUMENT_OFFSET, JSON_INDENT_SPACES } from '../script-utils.js'

const BUDGET_FILE = 'benchmarks/bundle-budgets.json'
const ID_WIDTH = 50
const LIBRARY_WIDTH = 11
const SIZE_WIDTH = 10
const METRICS: readonly (keyof BundleSizes)[] = ['minified', 'gzip', 'brotli']

const sizesPattern = { minified: P.number, gzip: P.number, brotli: P.number }
const bundleBudgetsPattern = {
  policy: P.string,
  lowerHintRatio: P.number,
  budgetReasons: P.optional(P.record(P.string, P.string)),
  budgets: P.record(P.string, sizesPattern),
}

const bytes = (value: number) => `${value.toLocaleString('en-US')} B`

function printMeasurements(measurements: readonly BundleMeasurement[]) {
  const header = [
    'bundle'.padEnd(ID_WIDTH),
    'library'.padEnd(LIBRARY_WIDTH),
    ...METRICS.map((m) => m.padStart(SIZE_WIDTH)),
  ]
  console.log(header.join(' '))
  for (const { id, library, sizes } of measurements) {
    const cells = METRICS.map((metric) => String(sizes[metric]).padStart(SIZE_WIDTH))
    console.log([id.padEnd(ID_WIDTH), library.padEnd(LIBRARY_WIDTH), ...cells].join(' '))
  }
}

const PERCENT = 100

/** Prints the modules of one ts-match bundle (`--modules '{ match }'`) with their minified bytes and share. */
function printModules(measurements: readonly BundleMeasurement[], id: string): readonly string[] {
  const measurement = measurements.find((m) => m.library === 'ts-match' && m.id === id)
  if (measurement === undefined) {
    return [`--modules: no ts-match bundle "${id}"; pass an id from the bundle column above, for example '{ match }'`]
  }
  console.log(`\nmodules of ${id} (minified bytes; gzip and brotli compress across modules, so they are not split)`)
  for (const { path, bytes } of measurement.modules) {
    const share = ((bytes / measurement.sizes.minified) * PERCENT).toFixed(1)
    console.log(`${path.padEnd(ID_WIDTH)} ${String(bytes).padStart(SIZE_WIDTH)} ${`${share}%`.padStart(SIZE_WIDTH)}`)
  }
  return []
}

/** Flattens `{ id: { gzip: n } }` into `"id (gzip)": n` so one ceiling check covers every metric. */
function flatten(entries: readonly (readonly [string, BundleSizes])[]): CeilingMeasurement[] {
  return entries.flatMap(([id, sizes]) => METRICS.map((metric) => ({ id: `${id} (${metric})`, value: sizes[metric] })))
}

function checkBudgets(measurements: readonly BundleMeasurement[]): readonly string[] {
  const file = readJsonFile(BUDGET_FILE)
  assertMatching(bundleBudgetsPattern, file)
  const own = measurements.filter((measurement) => measurement.library === 'ts-match')
  const budgets = Object.fromEntries(
    flatten(Object.entries(file.budgets)).map((budget) => [budget.id, budget.value] as const),
  )
  const report = evaluateCeilings(flatten(own.map((m) => [m.id, m.sizes] as const)), budgets, {
    label: 'bundle',
    lowerHintRatio: file.lowerHintRatio,
    formatValue: bytes,
  })
  for (const hint of report.hints) console.log(`hint: ${hint}`)
  const validReasonKeys = new Set(
    Object.keys(file.budgets).flatMap((id) => [`budgets.${id}`, ...METRICS.map((metric) => `budgets.${id}.${metric}`)]),
  )
  return [...report.failures, ...validateBudgetReasons(file.budgetReasons, validReasonKeys, 'bundle')]
}

function proposeBudgets(measurements: readonly BundleMeasurement[]) {
  const own = measurements.filter((measurement) => measurement.library === 'ts-match')
  console.log(JSON.stringify(Object.fromEntries(own.map((m) => [m.id, m.sizes])), undefined, JSON_INDENT_SPACES))
}

const args = process.argv.slice(CLI_ARGUMENT_OFFSET)
const measurements = await measureBundles()
printMeasurements(measurements)
if (hasFlag(args, '--propose')) proposeBudgets(measurements)
const modulesId = flagValue(args, '--modules')

const failures = measurements.flatMap(({ id, problems }) => problems.map((problem) => `${id}: ${problem}`))
if (modulesId !== undefined) failures.push(...printModules(measurements, modulesId))
if (hasFlag(args, '--check')) failures.push(...checkBudgets(measurements))

exitWithFailures(
  'bundle benchmark failed',
  failures,
  `Find what grew with \`bun run bench:bundle -- --modules '<bundle>'\`. Budgets live in ${BUDGET_FILE}; raising one needs a stated reason (no-cheating "budget").`,
)
if (failures.length === 0) console.log(`\nbundle benchmark ok (${measurements.length} bundles)`)
