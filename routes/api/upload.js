const express = require('express')
const fs = require('fs')
const os = require('os')
const multer = require('multer')
const { uploadFile } = require('../../utils/gridfsUtils')
const { requireRole } = require('../../utils/authUtils')
const { FILE_UPLOAD_LIMIT } = /** @type {any} */ (require('../../config'))
const router = express.Router()
const log = require('../../utils/logHandler')
const sendResponse = require('../../utils/resUtils')
const cache = require('../../utils/cache')
const { cacheControl } = require('../../utils/cacheControl')
// on disk, so an upload doesn't have to fit in memory
const upload = multer({
  storage: multer.diskStorage({ destination: os.tmpdir() }),
  defParamCharset: 'utf8',
  limits: {
    fileSize: FILE_UPLOAD_LIMIT,
    // text fields are kept in memory, and an upload needs none
    fields: 10,
  },
})

router.post(
  '',
  cacheControl('noStore'),
  requireRole('user'),
  upload.single('file'),
  async (req, res) => {
    try {
      if (!req.file) {
        return sendResponse.error(res, 400, 'No file uploaded')
      }
      const fileId = await uploadFile(
        fs.createReadStream(req.file.path),
        req.file.originalname,
        { contentType: req.file.mimetype, size: req.file.size }
      )
      await Promise.all([
        cache.delPattern('files:'),
        cache.delPattern('search:'),
        cache.del('stats:overview'),
      ])
      log.info(`File uploaded: ${req.file.originalname} (ID: ${fileId})`)
      return sendResponse(res, 200).json({
        message: 'File uploaded successfully',
        fileId,
      })
    } catch (error) {
      log.error('Upload error:', error)
      return sendResponse.error(res, 500, 'File upload failed')
    } finally {
      if (req.file) {
        await fs.promises
          .rm(req.file.path, { force: true })
          .catch((error) => log.warn('Could not remove the upload:', error))
      }
    }
  }
)

module.exports = router
