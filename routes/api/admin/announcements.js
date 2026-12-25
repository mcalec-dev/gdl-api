const router = require('express').Router()
const { BASE_PATH } = /** @type {any} */ (require('../../../config'))
const log = require('../../../utils/logHandler')
const { requireRole } = require('../../../utils/authUtils')
const Announcement = require('../../../models/Announcement')
const sendResponse = require('../../../utils/resUtils')
const cache = require('../../../utils/cache')
const { cacheControl } = require('../../../utils/cacheControl')
const {
  PRECONDITION_FAILED,
  createEtag,
  getEditFilter,
} = require('../../../utils/preconditions')

router.get(
  '/',
  cacheControl('noStore'),
  requireRole('admin'),
  async (req, res) => {
    try {
      const announcements = await Announcement.find()
        .sort({ created: -1 })
        .select('-_id')
        .lean()
      return sendResponse(res, 200).json({
        announcements: announcements.map((announcement) => ({
          ...announcement,
          etag: createEtag(announcement),
        })),
      })
    } catch (error) {
      log.error('Error fetching announcements:', error)
      return sendResponse(res, 500)
    }
  }
)

router.post(
  '/',
  cacheControl('noStore'),
  requireRole('admin'),
  async (req, res) => {
    try {
      const uuid = require('uuid').v4()
      const user = /** @type {any} */ (req.user)
      const { title, message, severity } = req.body
      if (!title) {
        return sendResponse(res, 400, 'Title is required')
      }
      const createdAnncouncement = new Announcement({
        title,
        message,
        severity,
        author: String(user?.username),
        created: Date.now(),
        modified: Date.now(),
        uuid,
      })
      await createdAnncouncement.save()
      await cache.del('announcements:public')
      log.debug('Announcement created:', createdAnncouncement)
      res.location(`${BASE_PATH}/api/admin/announcements/${uuid}`)
      return sendResponse(res, 201).json({ uuid })
    } catch (error) {
      log.error('Error creating announcement:', error)
      return sendResponse.error(res, 500, 'Error creating announcement')
    }
  }
)

router.patch(
  ['/:uuid', '/:uuid/'],
  cacheControl('noStore'),
  requireRole('admin'),
  async (req, res) => {
    const { uuid } = req.params
    const { title, message, severity } = req.body
    const user = /** @type {any} */ (req.user)
    if (!uuid || typeof uuid !== 'string') {
      log.debug('Invalid UUID parameter:', uuid)
      return sendResponse.error(res, 400, 'Invalid UUID parameter')
    }
    if (!severity) {
      log.debug('Severity not provided')
      return sendResponse.error(res, 400, 'Severity is required')
    }
    try {
      const filter = await getEditFilter(req, Announcement, uuid)
      if (!filter) return sendResponse.error(res, 412, PRECONDITION_FAILED)
      const updatedAnnouncement = await Announcement.findOneAndUpdate(
        filter,
        {
          ...(title !== undefined && { title: String(title) }),
          ...(message !== undefined && { message: String(message) }),
          severity: String(severity),
          author: String(user?.username),
          modified: Date.now(),
        },
        { returnDocument: 'after' }
      )
      if (!updatedAnnouncement) {
        if (filter.modified) {
          return sendResponse.error(res, 412, PRECONDITION_FAILED)
        }
        return sendResponse.error(res, 404, 'Announcement not found')
      }
      await cache.del('announcements:public')
      log.debug('Announcement updated:', updatedAnnouncement)
      return sendResponse(res, 204)
    } catch (error) {
      log.error('Error updating announcement:', error)
      return sendResponse.error(res, 500, 'Error updating announcement')
    }
  }
)

router.delete(
  ['/:uuid', '/:uuid/'],
  cacheControl('noStore'),
  requireRole('admin'),
  async (req, res) => {
    const { uuid } = req.params
    if (!uuid || typeof uuid !== 'string') {
      log.debug('Invalid UUID parameter:', uuid)
      return sendResponse.error(res, 400, 'Invalid UUID parameter')
    }
    if (!req.user) {
      log.warn('Unauthorized access attempt to delete announcement')
      return sendResponse.error(res, 401, 'Unauthorized')
    }
    try {
      const filter = await getEditFilter(req, Announcement, uuid)
      if (!filter) return sendResponse.error(res, 412, PRECONDITION_FAILED)
      const deletedAnnouncement = await Announcement.findOneAndDelete(filter)
      if (!deletedAnnouncement) {
        if (filter.modified) {
          return sendResponse.error(res, 412, PRECONDITION_FAILED)
        }
        log.debug('Announcement not found for deletion:', uuid)
        return sendResponse.error(res, 404, 'Announcement not found')
      }
      await cache.del('announcements:public')
      log.debug('Announcement deleted:', deletedAnnouncement)
      return sendResponse(res, 204)
    } catch (error) {
      log.error('Error deleting announcement:', error)
      return sendResponse.error(res, 500, 'Error deleting announcement')
    }
  }
)

module.exports = router
