const router = require('express').Router()
const log = require('../../utils/logHandler')
const { requireRole } = require('../../utils/authUtils')
const File = require('../../models/File')
const fs = require('fs').promises
const path = require('path')
const sendResponse = require('../../utils/resUtils')
const { cacheControl } = require('../../utils/cacheControl')
const { normalizeMimeType } = require('../../utils/file/mimeAndHash')
const { isAllowedFilesystemEntry } = require('../../utils/file/accessPolicy')
const { BASE_DIR } = /** @type {any} */ (require('../../config'))

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
async function handleDownload(req, res) {
  let uuid = req.query.uuid || req.body?.uuid
  if (!uuid) {
    log.debug('Missing uuid parameter')
    return sendResponse(res, 400, 'Missing uuid parameter')
  }
  // a number or object from a body, or a list when the query repeats it
  if (typeof uuid !== 'string') {
    return sendResponse.error(res, 400, 'uuid must be a string')
  }
  uuid = uuid.trim()
  try {
    const file = await File.findOne({ uuid }).lean()
    if (!file) {
      log.debug('File not found for uuid:', uuid)
      return sendResponse.error(res, 404, 'File not found')
    }
    const filePath = file?.paths?.local
    if (!filePath) {
      log.error('File path not found for uuid:', uuid)
      return sendResponse.error(res, 404, 'File path not found')
    }
    try {
      await fs.access(filePath)
    } catch (error) {
      log.error('File not accessible:', filePath, error)
      return sendResponse.error(res, 404, 'File not accessible')
    }
    // the record may be older than the rules about what can be served
    if (!(await isAllowedFilesystemEntry(filePath, BASE_DIR))) {
      log.warn('Download refused:', filePath)
      return sendResponse.error(
        res,
        403,
        'Access to this resource is forbidden'
      )
    }
    res.attachment(file.name)
    res.type(
      normalizeMimeType(file.mime, file.name) || 'application/octet-stream'
    )
    res.set('X-Content-Type-Options', 'nosniff')
    const isPost = req.method === 'POST'
    if (isPost) {
      // conditional and range requests only apply to GET and HEAD here
      delete req.headers['if-none-match']
      delete req.headers['if-modified-since']
    }
    return res.sendFile(path.resolve(filePath), {
      acceptRanges: !isPost,
      dotfiles: 'allow',
    })
  } catch (error) {
    log.error('Download error:', error)
    return sendResponse.error(res, 500, 'Error processing download request')
  }
}

router.get(
  '/',
  cacheControl('privateRevalidate'),
  requireRole('user'),
  async (req, res) => {
    await handleDownload(req, res)
  }
)

router.post(
  '/',
  cacheControl('privateRevalidate'),
  requireRole('user'),
  async (req, res) => {
    await handleDownload(req, res)
  }
)

module.exports = router
