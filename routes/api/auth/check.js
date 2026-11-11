const router = require('express').Router()
const log = require('../../../utils/logHandler')
const sendResponse = require('../../../utils/resUtils')
const { cacheControl } = require('../../../utils/cacheControl')
const { serializePublicUser } = require('../../../utils/authUtils')

router.get('/', cacheControl('noStore'), (req, res) => {
  try {
    const authenticated = Boolean(req.user && req.isAuthenticated())
    return sendResponse(res, 200).json({
      authenticated,
      user: authenticated ? serializePublicUser(req.user) : null,
    })
  } catch (error) {
    log.error('Error checking auth status:', error)
    return sendResponse.error(res, 500, 'Failed to check auth status')
  }
})

module.exports = router
