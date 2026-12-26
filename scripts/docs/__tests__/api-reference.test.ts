import { describe, expect, it } from 'vitest'
import {
  apiReferenceDifferences,
  documentedNames,
  documentedPatternHelpers,
  entryPointSections,
  patternReferenceDifferences,
} from '../api-reference.js'

const REFERENCE = [
  '# API reference',
  '',
  '## Entry points',
  '',
  '| Specifier | What |',
  '| --- | --- |',
  '| `@openwaggle/ts-match/ignored` | not an entry point section |',
  '',
  '## `@openwaggle/ts-match`',
  '',
  '| Export | What |',
  '| --- | --- |',
  '| `match` | starts a match |',
  '| `.with(pattern, handler)` | a method, not an export |',
  '',
  '### Types',
  '',
  '| `TypeA`, `TypeB` | grouped types |',
  '',
  '- `pOne`, `pTwo`',
  '- a sentence that mentions `notAnExport`',
  '',
  '## `@openwaggle/ts-match/group`',
  '',
  '| `group` | groups tags |',
].join('\n')

describe('entryPointSections and documentedNames', () => {
  it('reads identifiers from table first cells and code-only list items of each entry point section', () => {
    const sections = entryPointSections(REFERENCE)
    expect([...sections.keys()]).toEqual(['@openwaggle/ts-match', '@openwaggle/ts-match/group'])
    expect([...documentedNames(sections.get('@openwaggle/ts-match') ?? '')]).toEqual([
      'match',
      'TypeA',
      'TypeB',
      'pOne',
      'pTwo',
    ])
    expect([...documentedNames(sections.get('@openwaggle/ts-match/group') ?? '')]).toEqual(['group'])
  })
})

describe('apiReferenceDifferences', () => {
  it('passes when every entry point documents exactly its exports', () => {
    const exported = new Map([
      ['@openwaggle/ts-match', ['match', 'TypeA', 'TypeB', 'pOne', 'pTwo']],
      ['@openwaggle/ts-match/group', ['group']],
    ])
    expect(apiReferenceDifferences(exported, entryPointSections(REFERENCE))).toEqual([])
  })

  it('reports missing names, stale names, missing sections and unknown sections', () => {
    const exported = new Map([
      ['@openwaggle/ts-match', ['match', 'TypeA', 'pOne', 'pTwo', 'added']],
      ['@openwaggle/ts-match/errors', ['preview']],
    ])
    expect(apiReferenceDifferences(exported, entryPointSections(REFERENCE))).toEqual([
      'docs/reference/api.md: @openwaggle/ts-match does not document added',
      'docs/reference/api.md: @openwaggle/ts-match documents TypeB, which it does not export',
      'docs/reference/api.md: no "## `@openwaggle/ts-match/errors`" section',
      'docs/reference/api.md: "@openwaggle/ts-match/group" is not an entry point with types',
    ])
  })
})

describe('patternReferenceDifferences', () => {
  const string = () => true
  const number = () => true
  const rootModule = { P: { string, number }, pString: string, pNumber: number }
  const table = (rows: readonly string[]) =>
    ['| `P` helper | Named export | Matches |', '| --- | --- | --- |', ...rows].join('\n')

  it('reads the member and named export of each row, overloads included', () => {
    expect(
      documentedPatternHelpers(table(['| `P.map(k, v)` | `pMap` | maps |', '| `P.map([k, v])` | `pMap` | x |'])),
    ).toEqual([
      { member: 'map', named: 'pMap' },
      { member: 'map', named: 'pMap' },
    ])
  })

  it('passes when the table lists every member with the same helper', () => {
    const rows = documentedPatternHelpers(
      table(['| `P.string` | `pString` | strings |', '| `P.number` | `pNumber` | n |']),
    )
    expect(patternReferenceDifferences(rootModule, rows)).toEqual([])
  })

  it('reports missing and stale members and a named export that is a different helper', () => {
    const rows = documentedPatternHelpers(table(['| `P.string` | `pNumber` | strings |', '| `P.gone` | `pGone` | x |']))
    expect(patternReferenceDifferences(rootModule, rows)).toEqual([
      'docs/reference/patterns.md: missing P.number',
      'docs/reference/patterns.md: lists P.gone, not in P',
      'docs/reference/patterns.md: P.string is not the same helper as pNumber',
    ])
  })
})
