const router = require('express').Router()
const log = require('../../utils/logHandler')
const { requireRole } = require('../../utils/authUtils')
const File = require('../../models/File')
const fs = require('fs').promises
const sendResponse = require('../../utils/resUtils')
const { cacheControl } = require('../../utils/cacheControl')
const { checkETag } = require('../../utils/etag')
const { normalizeMimeType } = require('../../utils/file/mimeAndHash')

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
  uuid = uuid.trim()
  try {
    const file = await File.findOne({ uuid }).lean()
    if (!file) {
      log.debug('File not found for uuid:', uuid)
      return sendResponse.error(res, 404, 'File not found')
    }
    const filename = decodeURIComponent(
      (file.name || '').replace(/[^a-zA-Z0-9.-]/g, '_')
    )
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
    const stat = await fs.stat(filePath)
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
    res.setHeader(
      'Content-Type',
      normalizeMimeType(file.mime) || 'application/octet-stream'
    )
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Content-Length', stat.size)
    res.setHeader('Accept-Ranges', 'bytes')
    res.setHeader('Last-Modified', new Date(file.modified).toUTCString())
    if (checkETag(req, res, file.hash)) return
    const fileStream = require('fs').createReadStream(filePath)
    fileStream.pipe(res)
    fileStream.on('error', (error) => {
      log.error('File streaming error:', error)
      if (!res.headersSent) {
        return sendResponse.error(res, 500, 'Error streaming file')
      }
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
