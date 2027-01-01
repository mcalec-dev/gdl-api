const { randomBytes } = require('node:crypto')
const config = /** @type {any} */ (require('../config'))
const { getViteConfig } = require('./vite')

const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com'
// umami cloud serves its script from one host and collects on another
const UMAMI_CLOUD_ORIGIN = 'https://cloud.umami.is'
const UMAMI_CLOUD_COLLECTOR = 'https://gateway.umami.is'

/**
 * What the site pages may load besides their own files.
 *
 * @returns {Record<string, string[]>}
 */
function pageSources() {
  /** @type {Record<string, string[]>} */
  const sources = {
    'default-src': ["'self'"],
    'script-src': ["'self'"],
    // the pages and swagger ui still use style attributes
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'"],
    // the viewer shows yaml files from a data: url
    'frame-src': ["'self'", 'data:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'self'"],
  }
  if (config.TURNSTILE_ENABLED) {
    sources['script-src'].push(TURNSTILE_ORIGIN)
    sources['frame-src'].push(TURNSTILE_ORIGIN)
  }
  if (config.UMAMI_ENABLED) {
    const { origin } = new URL(config.UMAMI_SCRIPT_URL)
    sources['script-src'].push(origin)
    sources['connect-src'].push(origin)
    if (origin === UMAMI_CLOUD_ORIGIN) {
      sources['connect-src'].push(UMAMI_CLOUD_COLLECTOR)
    }
  }
  const vite = getViteConfig()
  if (vite.enabled) {
    for (const name of ['script-src', 'style-src', 'img-src', 'font-src']) {
      sources[name].push(vite.origin)
    }
    // hot reloading uses a websocket
    sources['connect-src'].push(vite.origin, vite.origin.replace(/^http/, 'ws'))
  }
  return sources
}

/**
 * Sets the content security policy of a page. An inline script only runs with
 * the nonce in `res.locals.cspNonce`.
 *
 * @returns {import('express').RequestHandler}
 */
function pagePolicy() {
  const sources = pageSources()
  return (req, res, next) => {
    const nonce = randomBytes(16).toString('base64')
    res.locals.cspNonce = nonce
    const policy = Object.entries(sources).map(([name, values]) => {
      const all =
        name === 'script-src' ? [...values, `'nonce-${nonce}'`] : values
      return `${name} ${all.join(' ')}`
    })
    res.set('Content-Security-Policy', policy.join('; '))
    next()
  }
}

module.exports = { pagePolicy }
