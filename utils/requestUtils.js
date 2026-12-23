const ipaddr = require('ipaddr.js')
const log = require('./logHandler')

/** @param {import('express').Request} req */
function getRequestIp(req) {
  const ip = String(req?.ip || '').trim()
  // an IPv4 address can arrive in several IPv6 forms, store one
  return ipaddr.isValid(ip) ? ipaddr.process(ip).toString() : ip
}
/**
 * @param {import('express').Request} req
 * @returns {string}
 */
function getRequestUserAgent(req) {
  const useragent = /** @type {any} */ (req).useragent
  if (typeof useragent === 'string') return useragent
  if (useragent && typeof useragent.source === 'string') {
    return useragent.source
  }
  return req?.useragent?.source || ''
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
/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
function setReqVars(req, res, next) {
  const reqAny = /** @type {any} */ (req)
  const ip = getRequestIp(req)
  reqAny.ip = ip
  reqAny.useragent = getRequestUserAgent(req)
  next()
}
module.exports = {
  getRequestIp,
  getRequestUserAgent,
  requestLogger,
  setReqVars,
}
