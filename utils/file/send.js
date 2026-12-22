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
  return res.sendFile(filePath)
}

module.exports = { sendStoredFile }
