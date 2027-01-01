const router = require('express').Router()
const log = require('../../utils/logHandler')
const sendResponse = require('../../utils/resUtils')
const { cacheControl } = require('../../utils/cacheControl')
const { unreachableDatabases } = require('../../utils/readiness')

router.get('/', cacheControl('noStore'), async (req, res) => {
  log.debug('Sent health check response for GET request')
  return sendResponse(res, 204)
})

router.get('/ready', cacheControl('noStore'), async (req, res) => {
  const down = await unreachableDatabases()
  if (down.length === 0) return sendResponse(res, 204)
  return sendResponse.error(res, 503, `Unreachable: ${down.join(', ')}`)
})

router.post('/', cacheControl('noStore'), async (req, res) => {
  log.debug('Sent health check response for POST request')
  return sendResponse(res, 204)
})

router.put('/', cacheControl('noStore'), async (req, res) => {
  log.debug('Sent health check response for PUT request')
  return sendResponse(res, 204)
})

router.delete('/', cacheControl('noStore'), async (req, res) => {
  log.debug('Sent health check response for DELETE request')
  return sendResponse(res, 204)
})

router.patch('/', cacheControl('noStore'), async (req, res) => {
  log.debug('Sent health check response for PATCH request')
  return sendResponse(res, 204)
})

router.options('/', cacheControl('noStore'), async (req, res) => {
  log.debug('Sent health check response for OPTIONS request')
  return sendResponse(res, 204)
})

router.head('/', cacheControl('noStore'), async (req, res) => {
  log.debug('Sent health check response for HEAD request')
  return sendResponse(res, 204)
})

module.exports = router
