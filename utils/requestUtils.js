const ipaddr = require('ipaddr.js')
const log = require('./logHandler')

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
  requestLogger,
}
