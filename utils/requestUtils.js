const ipaddr = require('ipaddr.js')
const log = require('./logHandler')
const sendResponse = require('./resUtils')

/** @param {import('express').Request} req */
function getRequestIp(req) {
  const ip = String(req?.ip || '').trim()
  // an IPv4 address can arrive in several IPv6 forms, store one
  return ipaddr.isValid(ip) ? ipaddr.process(ip).toString() : ip
}
/** @param {import('express').Request} req */
function getRequestUserAgent(req) {
  // sessions need a value, not every client sends the header
  return req.get('user-agent')?.trim() || 'unknown'
}
/**
 * Answers 400 when a body field is there but isn't text. The spec validator
 * only sees a URL spelled with the same trailing slash as in openapi.yaml.
 *
 * @param {...string} fields
 * @returns {import('express').RequestHandler}
 */
function requireText(...fields) {
  return (req, res, next) => {
    const wrong = fields.find((field) => {
      const value = req.body?.[field]
      return value != null && typeof value !== 'string'
    })
    if (wrong) return sendResponse.error(res, 400, `${wrong} must be a string`)
    return next()
  }
}
/**
 * @param {import('express').Request} req
 */
function requestLogger(req) {
  const ip = getRequestIp(req)
  const url = req.url
  const useragent = getRequestUserAgent(req)
  log.info('Incoming request', { ip, url, useragent })
}
module.exports = {
  getRequestIp,
  getRequestUserAgent,
  requireText,
  requestLogger,
}
