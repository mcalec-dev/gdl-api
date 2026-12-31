const router = require('express').Router()
const { requireRole } = require('../../utils/authUtils')
const File = require('../../models/File')
const Directory = require('../../models/Directory')
const log = require('../../utils/logHandler')
const sendResponse = require('../../utils/resUtils')
const cache = require('../../utils/cache')
const { cacheControl } = require('../../utils/cacheControl')
const { isBlockedPath } = require('../../utils/file/accessPolicy')

router.get(
  ['/:uuid/:type', '/:uuid/:type/'],
  requireRole('user'),
  cacheControl('privateMedium'),
  async (req, res) => {
    const { uuid, type } = req.params
    if (!uuid || typeof uuid !== 'string') {
      log.debug('Invalid UUID parameter:', uuid)
      return sendResponse.error(res, 400, 'Invalid UUID parameter')
    }
    if (!type || typeof type !== 'string') {
      log.debug('Invalid type parameter:', type)
      return sendResponse.error(res, 400, 'Invalid type parameter')
    }
    try {
      const found = await cache.wrap(`uuid:${uuid}:${type}`, 300, async () => {
        const query = { uuid: { $eq: uuid } }
        if (type === 'file') {
          const file = await File.findOne(query).lean()
          return file ? { kind: 'file', data: file } : null
        }
        if (type === 'directory') {
          const directory = await Directory.findOne(query).lean()
          return directory ? { kind: 'directory', data: directory } : null
        }
        return null
      })
      // checked outside the cache, which can outlive a change to the rules
      const blocked = found && (await isBlockedPath(found.data.paths?.relative))
      const entry = blocked ? null : found
      if (type === 'file') {
        if (!entry || entry.kind !== 'file') {
          log.debug('File not found for UUID:', uuid)
          return sendResponse.error(res, 404, 'File not found')
        }
        return sendResponse(res, 200).json(entry.data)
      } else if (type === 'directory') {
        if (!entry || entry.kind !== 'directory') {
          log.debug('Directory not found for UUID:', uuid)
          return sendResponse.error(res, 404, 'Directory not found')
        }
        return sendResponse(res, 200).json(entry.data)
      } else {
        log.debug('Invalid type parameter value:', type)
        return sendResponse.error(res, 400, 'Invalid type parameter value')
      }
    } catch (error) {
      log.error('Error retrieving file by UUID:', error)
      return sendResponse.error(res, 500, 'Internal Server Error')
    }
  }
)

module.exports = router
