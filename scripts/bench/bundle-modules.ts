/** Minified bytes one module leaves in a bundle. */
export interface BundleModule {
  /** Path from the first `dist/` or `dist-cjs/` folder, for example `dist/errors/preview.js`, else the input path as Bun gave it. */
  readonly path: string
  readonly bytes: number
}

/**
 * Turns Bun's `bytesInOutput` metafile figures into the modules of one bundle,
 * largest first. Paths keep only the part from `dist/` or `dist-cjs/`, so the
 * table reads the same on every machine; the generated entry and modules that
 * left no bytes are dropped.
 *
 * @param bytesInOutput - Minified bytes per bundled input path.
 * @returns Modules that reached the bundle, largest first, ties by path.
 */
export function bundleModules(bytesInOutput: Readonly<Record<string, number>>): readonly BundleModule[] {
  return Object.entries(bytesInOutput)
    .map(([path, bytes]) => ({ path: path.replaceAll('\\', '/').replace(/^.*?\/(dist(-cjs)?\/)/, '$1'), bytes }))
    .filter(({ path, bytes }) => bytes > 0 && !/(^|\/)entry-\d+\.(mjs|cjs)$/.test(path))
    .sort((a, b) => b.bytes - a.bytes || a.path.localeCompare(b.path))
}
