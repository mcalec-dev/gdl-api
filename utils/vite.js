const fs = require('node:fs/promises')
const path = require('node:path')

const VITE_DEV_SERVER = process.env.VITE_DEV_SERVER === 'true'
const VITE_ORIGIN = process.env.VITE_ORIGIN || 'http://127.0.0.1:5173'
const MANIFEST_PATH = path.resolve(
  __dirname,
  '..',
  'public',
  'build',
  '.vite',
  'manifest.json'
)
const STYLESHEET_KEY = 'public/css/main.css'

/**
 * @typedef {Object} ViteManifestEntry
 * @property {string} file
 * @property {boolean} [isEntry]
 * @property {string} [src]
 * @property {string[]} [imports]
 * @property {string[]} [dynamicImports]
 * @property {string[]} [css]
 * @property {string[]} [assets]
 */

/** @typedef {Record<string, ViteManifestEntry>} ViteManifest */

/** @type {Promise<ViteManifest> | null} */
let manifestPromise = null

/**
 * @returns {Promise<ViteManifest>}
 */
function loadManifest() {
  if (!manifestPromise) {
    manifestPromise = fs
      .readFile(MANIFEST_PATH, 'utf8')
      .then((content) => /** @type {ViteManifest} */ (JSON.parse(content)))
      .catch((error) => {
        manifestPromise = null
        throw error
      })
  }
  return manifestPromise
}

/**
 * Collects an entry's imported JavaScript and CSS dependencies.
 *
 * @param {ViteManifest} manifest
 * @param {string} key
 * @param {Set<string>} visited
 * @param {Set<string>} imports
 * @param {Set<string>} css
 */
function collectDependencies(manifest, key, visited, imports, css) {
  if (visited.has(key)) return
  visited.add(key)
  const chunk = manifest[key]
  if (!chunk) {
    throw new Error(`Vite manifest entry not found: ${key}`)
  }
  for (const file of chunk.css || []) {
    css.add(file)
  }
  for (const importedKey of chunk.imports || []) {
    const importedChunk = manifest[importedKey]
    if (!importedChunk) {
      throw new Error(
        `Vite imported chunk not found in manifest: ${importedKey}`
      )
    }
    if (importedChunk.file.endsWith('.js')) {
      imports.add(importedChunk.file)
    }
    collectDependencies(manifest, importedKey, visited, imports, css)
  }
}

/**
 * @param {string} entry
 * @returns {Promise<{file: string, imports: string[], css: string[]}>}
 */
async function getViteAssets(entry) {
  const manifest = await loadManifest()
  const key = `public/js/${entry}.js`
  const chunk = manifest[key]
  if (!chunk) {
    throw new Error(`Vite entry not found: ${key}`)
  }
  const imports = new Set()
  const css = new Set()
  collectDependencies(manifest, key, new Set(), imports, css)
  return {
    file: chunk.file,
    imports: [...imports].filter((file) => file !== chunk.file),
    css: [...css],
  }
}

/**
 * @returns {Promise<string>}
 */
async function getViteStylesheet() {
  const manifest = await loadManifest()
  const chunk = manifest[STYLESHEET_KEY]
  if (!chunk) {
    throw new Error(`Vite stylesheet not found: ${STYLESHEET_KEY}`)
  }
  return chunk.file
}

/**
 * @returns {{ enabled: boolean, origin: string }}
 */
function getViteConfig() {
  return {
    enabled: VITE_DEV_SERVER,
    origin: VITE_ORIGIN,
  }
}

module.exports = {
  loadManifest,
  getViteAssets,
  getViteStylesheet,
  getViteConfig,
}
