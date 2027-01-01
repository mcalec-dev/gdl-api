const path = require('path')
const { BASE_DIR } = /** @type {any} */ (require('../../config'))
const log = require('../logHandler')
const sendResponse = require('../resUtils')
const { getFileMime } = require('./mimeAndHash')
const { queueImageTask } = require('../image/queue')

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
 * Processes an image when it's its turn, and sends it.
 *
 * @param {import('express').Response} res
 * @param {import('sharp').Sharp} image
 * @param {string} errorMessage
 */
async function sendImage(res, image, errorMessage) {
  let data
  try {
    // nothing to do for a client that left while waiting
    data = await queueImageTask(async () =>
      res.destroyed ? null : image.toBuffer()
    )
  } catch (/** @type {any} */ error) {
    res.removeHeader('Content-Disposition')
    if (error?.status === 503) {
      res.set('Retry-After', '5')
      return sendResponse.error(res, 503, error.message)
    }
    log.error(`${errorMessage}:`, error)
    return sendResponse.error(res, 500, errorMessage)
  }
  if (data) res.end(data)
}

module.exports = { sendStoredFile, sendImage }
