const path = require('path')
const { BASE_DIR } = /** @type {any} */ (require('../../config'))
const log = require('../logHandler')
const sendResponse = require('../resUtils')
const { getFileMime } = require('./mimeAndHash')

// types a browser can run scripts from
const SCRIPTABLE_MIME = /^text\/html$|[/+]xml$/i
// blocks scripts and forms, but pages can still load their own images and css
const STORED_FILE_CSP = "sandbox allow-same-origin; script-src 'none'"

/**
 * @param {import('express').Response} res
 * @param {string} filePath
 */
async function sendStoredFile(res, filePath) {
  const mimeType = (await getFileMime(filePath)) || 'application/octet-stream'
  res.type(mimeType)
  res.set('X-Content-Type-Options', 'nosniff')
  if (SCRIPTABLE_MIME.test(mimeType)) {
    res.set('Content-Security-Policy', STORED_FILE_CSP)
  }
  // relative to the library, so only hidden folders inside it are refused
  const root = path.resolve(BASE_DIR)
  return res.sendFile(path.relative(root, filePath), { root })
}

/**
 * Pipes a processed image and handles damaged files, since an unhandled stream
 * error would stop the whole server.
 *
 * @param {import('express').Response} res
 * @param {import('sharp').Sharp} image
 * @param {string} errorMessage
 */
function sendImageStream(res, image, errorMessage) {
  image.on('error', (error) => {
    log.error(`${errorMessage}:`, error)
    if (res.headersSent) {
      res.destroy()
      return
    }
    res.removeHeader('Content-Disposition')
    sendResponse.error(res, 500, errorMessage)
  })
  image.pipe(res)
}

module.exports = { sendStoredFile, sendImageStream }
