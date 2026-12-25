const log = require('./logHandler')
const sendResponse = require('./resUtils')
const { getAllowedOrigins } = require('./urlUtils')

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

/**
 * Blocks requests that change data when a browser says another site sent them.
 *
 * @returns {import('express').RequestHandler}
 */
function csrfProtection() {
  const allowedOrigins = getAllowedOrigins()
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next()
    const site = req.get('sec-fetch-site')
    const origin = req.get('origin')
    // api clients send neither header, browsers always send at least one
    if (!site && !origin) return next()
    if (site === 'same-origin' || site === 'none') return next()
    if (origin && URL.canParse(origin)) {
      const url = new URL(origin)
      if (allowedOrigins.has(url.origin)) return next()
      // older browsers and plain http only send the origin
      if (!site && url.host === req.host) return next()
    }
    log.warn('Blocked cross-site request:', req.method, req.path, origin)
    return sendResponse(res, 403, 'Cross-site request blocked')
  }
}

module.exports = { csrfProtection }
