const router = require('express').Router()
const log = require('../../utils/logHandler')
const File = require('../../models/File')
const { requireRole } = require('../../utils/authUtils')
const { cacheControl } = require('../../utils/cacheControl')
const { buildUrl, getRequestOrigin } = require('../../utils/urlUtils')
const sendResponse = require('../../utils/resUtils')
router.get(
  '/',
  cacheControl('noStore'),
  requireRole('user'),
  async (req, res) => {
    try {
      const getRandomImage = await File.aggregate([{ $sample: { size: 1 } }])
      if (!getRandomImage || getRandomImage.length === 0) {
        log.debug('No random file found in database')
        return sendResponse(res, 404, 'No files found')
      }
      const randomImage = getRandomImage[0]
      return sendResponse(res, 200).json({
        file: String(randomImage.name),
        path: String(randomImage.paths.remote),
        collection: String(randomImage.collection),
        author: String(randomImage.author),
        size: Number(randomImage.size),
        url: buildUrl(await getRequestOrigin(req), randomImage.paths.remote),
        created: randomImage.created,
        modified: randomImage.modified,
        type: String(randomImage.type),
        hash: String(randomImage.hash),
        uuid: String(randomImage.uuid),
      })
    } catch (error) {
      log.error('Error in random route:', error)
      return sendResponse.error(res, 500, 'Internal server error')
    }
  }
)
module.exports = router
