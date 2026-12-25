const { STATUS_CODES } = require('http')
const { NAME } = require('../config')
const log = require('./logHandler')
const { POLICIES, setCachePolicy } = require('./cacheControl')

/** @import { ResponseOptions } from './types' */

// headers only allow plain text, and quotes in the name have to be escaped
const REALM = JSON.stringify(NAME.replace(/[^\x20-\x7e]/gu, '?'))

/**
 * @param {import('express').Response} res
 * @param {number} status
 * @returns {void}
 */
function noStoreOnError(res, status) {
  if (status >= 400) res.set('Cache-Control', POLICIES.noStore)
}

/**
 * @param {import('express').Response} res
 * @param {number} status
 * @param {ResponseOptions} [options]
 */
function applyCache(res, status, options = {}) {
  if (status >= 400) {
    noStoreOnError(res, status)
  } else if (options.cache) {
    setCachePolicy(res, options.cache)
  }
}

/**
 * @param {import('express').Response} res
 * @param {number} status
 * @param {string | null} [message]
 */
function validate(res, status, message = null) {
  if (
    !res ||
    typeof res.status !== 'function' ||
    typeof res.json !== 'function' ||
    typeof res.end !== 'function' ||
    typeof res.type !== 'function'
  ) {
    throw new TypeError('Expected an Express response object')
  }
  if (!Number.isInteger(status) || status < 100 || status > 599) {
    throw new RangeError('Invalid HTTP status code')
  }
  if (message !== null && typeof message !== 'string') {
    throw new TypeError('Message must be a string or null')
  }
}

/**
 * @param {import('express').Response} res
 * @param {number} status
 * @param {object} json
 * @param {ResponseOptions} [options]
 */
function sendJson(res, status, json, options = {}) {
  validate(res, status)
  if (typeof json !== 'object' || json === null) {
    throw new Error('JSON must be a non-null object or array')
  }
  if (status === 204) {
    log.warn('Status code 204 should not include a JSON body.')
    return res.status(204).end()
  }
  applyCache(res, status, options)
  return res.status(status).json(json)
}

/**
 * @param {import('express').Response} res
 * @param {number} status
 * @param {string | null} [message]
 * @param {ResponseOptions} [options]
 * @returns {{ json: (json: object) => unknown }}
 */
function sendResponse(res, status, message = null, options = {}) {
  validate(res, status, message)
  if (status === 204) {
    if (message) {
      log.warn('Status code 204 should not include a message.')
    }
    res.status(204).end()
    return {
      json: () => {
        log.warn('Ignored .json() call on 204 No Content response.')
        return undefined
      },
    }
  }
  let sent = false
  if (status >= 400) {
    sent = true
    // clients of these endpoints read message, the standard name is detail
    sendError(res, status, message, {
      extensions: { message: message ?? STATUS_CODES[status] ?? 'Error' },
    })
  } else {
    applyCache(res, status, options)
    if (message !== null) {
      sent = true
      res.status(status).json({ message, status })
    }
  }
  return {
    /** @param {object} json */
    json: (json) => {
      if (sent) {
        log.warn(
          'Response already sent with message; skipping second .json() call.'
        )
        return undefined
      }
      sent = true
      return sendJson(res, status, json)
    },
  }
}

/**
 * @param {import('express').Response} res
 * @param {number} status
 * @param {string | null} [message]
 * @param {{
 *   type?: string,
 *   title?: string,
 *   instance?: string,
 *   extensions?: Record<string, unknown>
 * }} [options]
 */
function sendError(res, status, message = null, options = {}) {
  validate(res, status, message)
  if (status < 400 || status >= 600) {
    throw new RangeError(
      'Problem Details responses require a 4xx or 5xx status'
    )
  }
  const extensions = options.extensions || {}
  const reserved = new Set(['type', 'title', 'status', 'detail', 'instance'])
  for (const key of Object.keys(extensions)) {
    if (reserved.has(key)) {
      throw new TypeError(`Cannot override Problem Details member: ${key}`)
    }
  }
  const problem = {
    type: options.type ?? 'about:blank',
    title: options.title ?? STATUS_CODES[status],
    status,
    ...(message ? { detail: message } : {}),
    ...(options.instance ? { instance: options.instance } : {}),
    ...extensions,
  }
  noStoreOnError(res, status)
  // required on every 401, browsers only show a popup for schemes like Basic
  if (status === 401) res.set('WWW-Authenticate', `Cookie realm=${REALM}`)
  return res.status(status).type('application/problem+json').json(problem)
}

sendResponse.json = sendJson
sendResponse.error = sendError
module.exports = sendResponse
