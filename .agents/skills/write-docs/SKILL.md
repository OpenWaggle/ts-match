---
name: write-docs
description: Use before writing or editing README.md, docs/, examples/ or skills/ts-match/: page kinds, numbers behind claims, code blocks that compile, commands.
---

# Write ts-match docs

ts-match has three readers. A person evaluating or using the library reads `README.md` and the user docs it links: `docs/guides/`, `docs/reference/` and `docs/benchmarks.md`, all shipped in the package. A downstream coding agent reads the shipped skill `skills/ts-match/` (installed by `ts-match skill install` and read through `ts-match skill print`). A contributor reads `docs/design.md`, `docs/release.md`, `docs/adr/` and `CONTEXT.md`. A fact lives in one place and the others link to it.

Apply `.agents/skills/unslop/SKILL.md` to everything you write. This skill adds the rules specific to ts-match.

## Pick the page kind

| Kind        | What it is for                                                              | Shape                                                                                                                              |
| ----------- | --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `guide`     | One task: match a union, validate input at a boundary, add the ESLint rules | Says what it is and when to use it, then task headings, short steps and one example each. Links to the reference for every option. |
| `reference` | Exact facts to look up                                                      | One-line intro, then tables or lists: helper, signature, what it matches, the diagnostic it raises. No story.                      |
| `overview`  | How the parts fit                                                           | The model behind `match`, `matchBy`, patterns and exhaustiveness. One diagram at most.                                             |

`README.md` is a landing page: the pitch, install, a quick start, when to use the library, and links. Do not grow it with guide sections or catalogs. Guides live in `docs/guides/`, one task per page. Exact catalogs live in `docs/reference/`: `api.md` (every export of every entry point), `patterns.md` (every `P` helper), `diagnostics.md` (every `ts-match:` message), `limitations.md` and `examples.md`. The benchmark tables live in `docs/benchmarks.md`.

`bun run test:docs` compares `docs/reference/api.md` with the built package. Each entry point has a `##` section whose heading is the specifier in backticks, and the names in its table first cells and code-only list items must be exactly what that entry point exports. It also checks that `docs/reference/patterns.md` lists every member of `P`, each with the named export that is the same helper. A new export or helper fails the check until you document it there. The check runs in `bun run check` and CI, not in the pre-push `verify`, so run `bun run test:docs` yourself after adding an export.

The shipped skill follows the same split. `SKILL.md` is a short guide with a decision table, and each `references/<topic>.md` is reference material printed on demand. A new reference file also needs an entry in `REFERENCE_FILES` in `src/cli/index.ts`, or `ts-match skill print <topic>` cannot reach it.

## Claims need numbers

ts-match sells speed and size, so every performance or size claim names its measurement: "`{ match }` is 8.0 KB gzip" or "the `matchBy` scenario instantiates 1,234 types on TypeScript 7.1", never "lightweight" or "fast types".

- The comparison tables in `docs/benchmarks.md` between `<!-- benchmarks:types:start -->` and `<!-- benchmarks:types:end -->`, and between `<!-- benchmarks:bundle:start -->` and `<!-- benchmarks:bundle:end -->`, are generated. Regenerate them with `bun run docs:benchmarks`; never edit inside the markers. `bun run docs:benchmarks --check` fails a stale table, and no-cheating reports it as `generated-file`.
- A number outside the tables names the command that produced it and the compiler or runtime version.
- A comparison with ts-pattern states where ts-match is slower or bigger too. `benchmarks/runtime-exceptions.json` lists the runtime scenarios where it still is.

## Code blocks

- Every `ts` block in `README.md`, `docs/guides/`, `docs/reference/`, `docs/benchmarks.md` and `skills/ts-match/` compiles against `dist/`: `bun run test:docs` concatenates the blocks of each file into one module and type-checks it, so names must be unique within a page. The lib is ES2022 only: no `console`, `URL` or other host globals. To show code that must fail, put `// @ts-expect-error <the ts-match: message>` above the failing statement. Declare what an example needs (`type Action = …`, `declare const action: Action`) in the block, and import from `@openwaggle/ts-match`, never from `src/` or `dist/`.
- Files in `examples/` compile and run with `bun run test:examples`. Prefer linking a full example there to pasting a long one into a guide.
- Use a `text` fence for output, diagnostics and anything that is not TypeScript.
- No casts other than `as const`, and no `switch` in an example. The library exists to replace them.
- Write the code a user would write: strict mode, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`.

## Commands

A reader pastes a whole block, so write each shell block so that pasting it does the right thing:

- One command per block, or commands meant to run together in that order. Alternatives ("run one of these") go in separate blocks with a sentence before each, except the install block, which lists one line per package manager.
- No `$` or `>` prompts and no output. Put the explanation in the sentence before the block, not in a `#` comment.
- Contributor commands are `bun run <script>`. Consumer commands keep every package manager a consumer uses: npm, pnpm, Yarn and Bun.
- Write a placeholder the reader must change in uppercase, such as `VERSION`, and name it in the sentence before the block. Never use angle brackets in a shell block: the shell reads `<` as a redirect.

## Before you finish

1. `bun run test:docs` passes. It checks local links, the shipped skill's frontmatter and reference files, the description length of every skill, the API and patterns reference against the built package, and compiles the code blocks of the user docs and the shipped skill (run `bun run build` first in a fresh worktree).
2. `bun run test:examples` passes when you touched `examples/`.
3. `bun run docs:benchmarks --check` passes when you touched the comparison sections of `docs/benchmarks.md` or anything they measure.
4. Every fact the page had before is still in the docs. Check signatures, defaults, diagnostics text and limits against `src/` and `diagnostics/`, not memory.
5. A public API change updates the user docs (`docs/reference/api.md` at least, and the guide that covers it) and `skills/ts-match/` in the same PR (the `release` skill says why).
