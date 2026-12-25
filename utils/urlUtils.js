const config = require('../config')
const encodeurl = require('encodeurl')
const normalizeURL = require('normalize-url').default
const { toForwardSlash } = require('./pathUtils')

/** @param {unknown} value */
function normalizeSlashes(value) {
  return toForwardSlash(String(value || ''))
    .replace(/\/+/g, '/')
    .normalize()
}

function getBasePath() {
  return typeof config.BASE_PATH === 'string' ? config.BASE_PATH : ''
}

/** @param {{ headers?: { host?: string }, host?: string, protocol?: string } | undefined} req */
function getProtocol(req) {
  return typeof req?.protocol === 'string' ? req.protocol : 'https'
}

/** @param {string} value @param {(v: string) => string} encoder */
function encodeWithPlus(value, encoder) {
  return encoder(value).replace(/%20/g, '+')
}

/** @param {string} value @param {(v: string) => string} decoder */
function decodeWithPlus(value, decoder) {
  return decoder(value.replace(/\+/g, ' '))
}

/**
 * Express only uses X-Forwarded-Host for `req.host` when the proxy is trusted.
 *
 * @param {{ headers?: { host?: string }, host?: string, protocol?: string } | undefined} req
 */
async function resolveHost(req) {
  const host = req?.host || req?.headers?.host
  if (host) return host
  return Promise.resolve(config.HOST)
}

/** @param {{ headers?: { host?: string }, host?: string, protocol?: string } | undefined} req */
async function getRequestOrigin(req) {
  const protocol = getProtocol(req)
  let url
  try {
    url = new URL(`${protocol}://${await resolveHost(req)}`)
  } catch {
    // the host header comes from the client and can be invalid
    url = new URL(`${protocol}://${await config.HOST}`)
  }
  return `${url.protocol}//${url.host}`
}

/**
 * Leading slashes are collapsed so a path like `//example.com` cannot replace the host.
 *
 * @param {string} origin
 * @param {unknown} path absolute path that already includes the base path
 */
function buildUrl(origin, path) {
  return new URL(`/${String(path ?? '').replace(/^[\\/]+/, '')}`, origin).href
}

/** @param {{ headers?: { host?: string }, host?: string, protocol?: string } | undefined} req @param {string} suffix */
async function buildReqUrl(req, suffix = '') {
  return `${await getRequestOrigin(req)}${getBasePath()}${suffix}`
}

/** @param {{ headers?: { host?: string }, host?: string, protocol?: string }} req */
async function createApiUrl(req) {
  const origin = await getRequestOrigin(req)
  return (/** @type {string} */ path) =>
    buildUrl(origin, `${getBasePath()}/api${path}`)
}

/** @param {string} url */
function normalizeUrl(url) {
  try {
    return normalizeURL(String(url || ''))
  } catch {
    return normalizeSlashes(url)
  }
}

/** @param {string} path */
function normalizeUrlPath(path) {
  return normalizeSlashes(path)
}

/** @param {string} url */
function encodeUrl(url) {
  return encodeWithPlus(url, encodeurl)
}

/** @param {string} path */
function encodeUrlPath(path) {
  return encodeWithPlus(path, encodeURIComponent)
}

/** @param {string} url */
function decodeUrl(url) {
  return decodeWithPlus(url, decodeURI)
}

/** @param {string} path */
function decodeUrlPath(path) {
  return decodeWithPlus(path, decodeURIComponent)
}

/** @param {string} path */
async function constructUrl(path) {
  const host = await resolveHost(undefined)
  const url = new URL(path, `https://${host}`)
  return url.toString()
}

/** @param {string} path */
async function constructApiUrl(path) {
  const host = await resolveHost(undefined)
  const basePath = getBasePath()
  // the base needs a trailing slash and the path no leading one to keep /api
  const url = new URL(
    path.replace(/^\/+/, ''),
    `https://${host}${basePath}/api/`
  )
  return url.toString()
}

/** @param {{ headers?: { host?: string }, host?: string, protocol?: string }} req */
async function getApiUrl(req) {
  return buildReqUrl(req, '/api')
}

/** @param {{ headers?: { host?: string }, host?: string, protocol?: string }} req */
async function getHostUrl(req) {
  return buildReqUrl(req)
}

/** @returns {Set<string>} */
function getAllowedOrigins() {
  const protocol = config.NODE_ENV === 'production' ? 'https:' : 'http:'
  return new Set([
    new URL(`${protocol}//${config.HOST}`).origin,
    ...(Array.isArray(config.CORS_ALLOWED_ORIGINS)
      ? config.CORS_ALLOWED_ORIGINS.map((value) => {
          if (typeof value !== 'string') {
            throw new TypeError('CORS origins must be strings')
          }
          const url = new URL(value)
          if (
            !['http:', 'https:'].includes(url.protocol) ||
            url.username ||
            url.password
          ) {
            throw new Error(`Invalid CORS origin: ${value}`)
          }
          return url.origin
        })
      : []),
  ])
}

/**
 * @returns {import('cors').CorsOptions['origin']}
 */
function allowedCorsOrigins() {
  const allowedOrigins = getAllowedOrigins()
  return (origin, callback) => {
    if (!origin) return callback(null, true)
    try {
      return callback(null, allowedOrigins.has(new URL(origin).origin))
    } catch {
      return callback(null, false)
    }
  }
}

module.exports = {
  normalizeUrl,
  normalizeUrlPath,
  encodeUrl,
  encodeUrlPath,
  decodeUrl,
  decodeUrlPath,
  constructUrl,
  constructApiUrl,
  buildUrl,
  createApiUrl,
  getApiUrl,
  getHostUrl,
  getRequestOrigin,
  getAllowedOrigins,
  allowedCorsOrigins,
}
