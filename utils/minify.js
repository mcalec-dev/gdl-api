const fs = require('fs').promises
const path = require('path')
const CleanCSS = require('clean-css')
const glob = require('fast-glob')
const bytes = require('bytes')
const log = require('./logHandler')
const { toForwardSlash } = require('./pathUtils')

const PUBLIC_DIR = path.join(__dirname, '..', 'public')

/** @param {string} filePath */
async function minifyCSS(filePath) {
  try {
    const originalCode = await fs.readFile(filePath, 'utf8')
    const originalSize = Buffer.byteLength(originalCode, 'utf8')
    const minified = new CleanCSS({ level: 2 }).minify(originalCode)
    const diagnostics = [...minified.errors, ...minified.warnings]
    if (diagnostics.length > 0) {
      throw new Error(
        'CleanCSS minification reported diagnostics for ' +
          filePath +
          ': ' +
          diagnostics.join('; ')
      )
    }
    const cssDir = path.join(PUBLIC_DIR, 'css')
    const relativePath = path.relative(cssDir, filePath)
    const outputDir = path.join(
      PUBLIC_DIR,
      'css',
      'min',
      path.dirname(relativePath)
    )
    const outputPath = path.join(outputDir, path.basename(relativePath))
    await fs.mkdir(outputDir, { recursive: true })
    await fs.writeFile(outputPath, minified.styles)
    const minifiedSize = Buffer.byteLength(minified.styles, 'utf8')
    const savings = ((1 - minifiedSize / originalSize) * 100).toFixed(1)
    log.info(
      `[CSS] ${relativePath} -> min/${relativePath} (${bytes(originalSize)} → ${bytes(minifiedSize)}, -${savings}%)`
    )
  } catch (error) {
    log.error('Error minifying CSS file:', filePath, error)
    throw error
  }
}

/** @returns {Promise<void>} */
async function processFiles() {
  try {
    const startTime = Date.now()
    const cssFiles = await glob(
      toForwardSlash(path.join(PUBLIC_DIR, 'css', '**', '*.css')),
      { ignore: ['**/min/**'] }
    )
    log.info(`Processing ${cssFiles.length} CSS files...`)
    await Promise.all(cssFiles.map(minifyCSS))
    const duration = ((Date.now() - startTime) / 1000).toFixed(2)
    log.info('CSS processing took:', `${duration}s`)
  } catch (error) {
    log.error('Error in CSS processing:', error)
    throw error
  }
}

if (require.main === module) {
  processFiles().catch((err) => {
    log.error(err)
    process.exit(1)
  })
}

module.exports = {
  processFiles,
  minifyCSS,
}
