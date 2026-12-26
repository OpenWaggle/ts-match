import { describe, expect, it } from 'vitest'
import { bundleModules } from '../bundle-modules.js'

describe('bundleModules', () => {
  it('keeps paths from dist/, drops the entry and empty modules, and sorts largest first', () => {
    const modules = bundleModules({
      '../../../../repo/dist/runtime/core.js': 120,
      '../../../../repo/dist/errors/preview.js': 300,
      'C:\\repo\\dist-cjs\\match\\index.js': 120,
      '../../../../repo/dist/index.js': 0,
      'entry-3.mjs': 16,
    })
    expect(modules).toEqual([
      { path: 'dist/errors/preview.js', bytes: 300 },
      { path: 'dist-cjs/match/index.js', bytes: 120 },
      { path: 'dist/runtime/core.js', bytes: 120 },
    ])
  })

  it('keeps a path without a dist/ folder as Bun gave it', () => {
    expect(bundleModules({ '../src/shared/keys.ts': 5 })).toEqual([{ path: '../src/shared/keys.ts', bytes: 5 }])
  })
})
