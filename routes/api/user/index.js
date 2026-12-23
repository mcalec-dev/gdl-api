const router = require('express').Router()
const log = require('../../../utils/logHandler')
const { createApiUrl } = require('../../../utils/urlUtils')
const sendResponse = require('../../../utils/resUtils')
const { cacheControl } = require('../../../utils/cacheControl')
const { serializePublicUser } = require('../../../utils/authUtils')

try {
  log.debug('Mounting announcements route')
  router.use('/announcements', require('./announcements'))
  log.debug('Mounting dashboard route')
  router.use('/dashboard', require('./dashboard'))
  log.debug('Mounting session route')
  router.use('/session', require('./session'))
  log.debug('Mounting color route')
  router.use('/color', require('./color'))
} catch (error) {
  log.error('Error initializing user routes:', error)
}

router.get('/', cacheControl('privateVeryShort'), async (req, res) => {
  const apiUrl = await createApiUrl(req)
  return sendResponse(res, 200).json({
    user: req.user ? serializePublicUser(req.user) : null,
    urls: {
      announcements: apiUrl('/user/announcements'),
      dashboard: apiUrl('/user/dashboard'),
      color: apiUrl('/user/color'),
      session: apiUrl('/user/session'),
    },
  })
})

module.exports = router
