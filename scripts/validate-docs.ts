import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { referenceProblems } from './docs/api-reference.js'
import { checkCodeBlocks, markdownFiles } from './docs/code-blocks.js'
import { agentSkillProblems, SHIPPED_SKILL_DIRECTORY, shippedSkillProblems } from './docs/skills.js'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
/** The user docs: every `ts` block in them compiles against `dist/`, like the shipped skill's. */
export const USER_DOCS = ['README.md', 'docs/benchmarks.md', 'docs/guides', 'docs/reference'] as const
const LINKED_DOCS = [...USER_DOCS, 'docs/design.md', 'docs/release.md', SHIPPED_SKILL_DIRECTORY] as const
const linkPattern = /!?\[[^\]]*\]\(([^)]+)\)/gu

/** Local link targets in `content` (relative to `baseDir`) that do not exist. */
export function missingLocalLinks(content: string, baseDir: string) {
  const missing: string[] = []
  for (const match of content.matchAll(linkPattern)) {
    const target = match[1]?.trim().split(/\s+/u)[0]?.split('#')[0]
    if (!target || /^(?:https?:|mailto:)/u.test(target)) continue
    if (!existsSync(resolve(baseDir, target))) missing.push(target)
  }
  return missing
}

function linkProblems() {
  return markdownFiles(ROOT, LINKED_DOCS).flatMap((docFile) => {
    const absolute = resolve(ROOT, docFile)
    return missingLocalLinks(readFileSync(absolute, 'utf8'), dirname(absolute)).map(
      (target) => `${docFile}: missing local link ${target}`,
    )
  })
}

async function main() {
  const sections = [
    { name: 'local links', problems: linkProblems() },
    { name: 'shipped skill', problems: shippedSkillProblems(ROOT) },
    { name: 'agent skills', problems: agentSkillProblems(ROOT) },
    { name: 'code blocks', problems: checkCodeBlocks(ROOT, [...USER_DOCS, SHIPPED_SKILL_DIRECTORY]) },
    { name: 'API and patterns reference', problems: await referenceProblems(ROOT) },
  ]
  const failed = sections.filter((section) => section.problems.length > 0)
  for (const section of failed) {
    console.error(`${section.name}:`)
    for (const problem of section.problems) console.error(`  ${problem}`)
  }
  if (failed.length > 0) {
    process.exitCode = 1
    return
  }
  console.log(`docs ok: ${sections.map((section) => section.name).join(', ')}`)
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main()
