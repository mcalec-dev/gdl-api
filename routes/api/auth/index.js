const router = require('express').Router()
const log = require('../../../utils/logHandler')
const { createApiUrl } = require('../../../utils/urlUtils')
const sendResponse = require('../../../utils/resUtils')
const { cacheControl } = require('../../../utils/cacheControl')

try {
  log.debug('Mounting check route')
  router.use('/check', require('./check'))
  log.debug('Mounting logout route')
  router.use('/logout', require('./logout'))
  log.debug('Mounting login route')
  router.use('/login', require('./login'))
  log.debug('Mounting register route')
  router.use('/provider', require('./provider'))
  log.debug('Mounting provider route')
  router.use('/register', require('./register'))
} catch (error) {
  log.error('Error mounting auth routes:', error)
}

router.get('/', cacheControl('publicStatic'), async (req, res) => {
  const apiUrl = await createApiUrl(req)
  return sendResponse(res, 200).json({
    urls: {
      check: apiUrl('/auth/check'),
      login: apiUrl('/auth/login'),
      logout: apiUrl('/auth/logout'),
      provider: apiUrl('/auth/provider'),
      register: apiUrl('/auth/register'),
    },
  })
})

module.exports = router
