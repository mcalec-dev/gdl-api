const express = require('express')
const multer = require('multer')
const { uploadFile } = require('../../utils/gridfsUtils')
const { requireRole } = require('../../utils/authUtils')
const { FILE_UPLOAD_LIMIT } = /** @type {any} */ (require('../../config'))
const router = express.Router()
const log = require('../../utils/logHandler')
const sendResponse = require('../../utils/resUtils')
const cache = require('../../utils/cache')
const { cacheControl } = require('../../utils/cacheControl')
const storage = multer.memoryStorage()
const upload = multer({
  storage,
  defParamCharset: 'utf8',
  limits: {
    fileSize: FILE_UPLOAD_LIMIT,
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
      const fileId = await uploadFile(req.file.buffer, req.file.originalname, {
        contentType: req.file.mimetype,
      })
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
    }
  }
)

module.exports = router
