const { rateLimit } = require('express-rate-limit')
const { RATE_LIMIT_WINDOW } = /** @type {any} */ (require('../config'))
const sendResponse = require('./resUtils')

/**
 * @param {Partial<import('express-rate-limit').Options>} options
 * @returns {import('express').RequestHandler}
 */
function createRateLimit(options) {
  return rateLimit({
    windowMs: RATE_LIMIT_WINDOW,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res, next, used) =>
      sendResponse.error(res, used.statusCode, used.message),
    validate: {
      trustProxy: true,
      xForwardedForHeader: true,
    },
    ...options,
  })
}

module.exports = { createRateLimit }
