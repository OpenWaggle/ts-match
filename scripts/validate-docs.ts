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

const FENCE = /^\s*(?:```|~~~)/u
const HEADING = /^#{1,6}\s+(.+?)\s*#*\s*$/u
const NOT_SLUG_CHARACTER = /[^\p{L}\p{M}\p{N}\s_-]/gu
const INLINE_LINK = /\[([^\]]*)\]\([^)]*\)/gu

/** The lines of `markdown` outside fenced code blocks, fence lines dropped. */
function linesOutsideFences(markdown: string) {
  let inFence = false
  return markdown.split('\n').filter((line) => {
    if (FENCE.test(line)) {
      inFence = !inFence
      return false
    }
    return !inFence
  })
}

/**
 * GitHub's anchor for each ATX (`#`) heading of a markdown file, `-1`, `-2` suffixes for repeats
 * included. Inline links in a heading count as their text. Setext headings, HTML anchors and
 * reference-style links in headings are not handled; the docs do not use them.
 */
export function headingAnchors(markdown: string) {
  const anchors = new Set<string>()
  const seen = new Map<string, number>()
  for (const line of linesOutsideFences(markdown)) {
    const text = HEADING.exec(line)?.[1]
    if (text === undefined) continue
    const slug = text.replace(INLINE_LINK, '$1').toLowerCase().replace(NOT_SLUG_CHARACTER, '').replace(/\s/gu, '-')
    const count = seen.get(slug) ?? 0
    seen.set(slug, count + 1)
    anchors.add(count === 0 ? slug : `${slug}-${String(count)}`)
  }
  return anchors
}

/** `#fragment` links in `content` (a markdown file at `file`) to a markdown heading that does not exist. */
export function missingAnchors(content: string, file: string) {
  const missing: string[] = []
  for (const match of linesOutsideFences(content).join('\n').matchAll(linkPattern)) {
    const link = match[1]?.trim().split(/\s+/u)[0] ?? ''
    const [target = '', fragment] = link.split('#')
    if (fragment === undefined || /^(?:https?:|mailto:)/u.test(target)) continue
    const targetFile = target === '' ? file : resolve(dirname(file), target)
    if (!targetFile.endsWith('.md') || (target !== '' && !existsSync(targetFile))) continue
    const targetContent = target === '' ? content : readFileSync(targetFile, 'utf8')
    if (!headingAnchors(targetContent).has(fragment)) missing.push(link)
  }
  return missing
}

function linkProblems() {
  return markdownFiles(ROOT, LINKED_DOCS).flatMap((docFile) => {
    const absolute = resolve(ROOT, docFile)
    const content = readFileSync(absolute, 'utf8')
    return [
      ...missingLocalLinks(content, dirname(absolute)).map((target) => `${docFile}: missing local link ${target}`),
      ...missingAnchors(content, absolute).map((link) => `${docFile}: missing heading for ${link}`),
    ]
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
