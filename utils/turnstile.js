const { TURNSTILE_ENABLED, TURNSTILE_SECRET_KEY } = /** @type {any} */ (
  require('../config')
)
const log = require('./logHandler')
const sendResponse = require('./resUtils')

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const VERIFY_TIMEOUT_MS = 5000
const MAX_TOKEN_LENGTH = 2048

// a new token can't fix these, the others mean the visitor has to try again
const SERVICE_ERRORS = [
  'missing-input-secret',
  'invalid-input-secret',
  'internal-error',
]

/** @param {string} token */
async function verifyToken(token) {
  const response = await fetch(VERIFY_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ secret: TURNSTILE_SECRET_KEY, response: token }),
    signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
  })
  const result = /** @type {any} */ (await response.json())
  if (result.success === true) return true
  const codes = [result['error-codes'] ?? []].flat()
  if (!response.ok && codes.length === 0) {
    throw new Error(`Turnstile answered with status ${response.status}`)
  }
  if (codes.some((code) => SERVICE_ERRORS.includes(code))) {
    throw new Error(`Turnstile check failed: ${codes.join(', ')}`)
  }
  log.warn('Turnstile token rejected:', codes.join(', '))
  return false
}

/** @type {import('express').RequestHandler} */
async function requireTurnstile(req, res, next) {
  if (!TURNSTILE_ENABLED) return next()
  const token = req.body?.turnstileToken
  if (typeof token !== 'string' || !token || token.length > MAX_TOKEN_LENGTH) {
    return sendResponse.error(res, 400, 'Complete the captcha and try again')
  }
  let verified
  try {
    verified = await verifyToken(token)
  } catch (error) {
    // letting requests through here would make the check easy to avoid
    log.error('Unable to verify the turnstile token:', error)
    return sendResponse.error(
      res,
      503,
      'The captcha service is unavailable, try again later'
    )
  }
  if (!verified) {
    return sendResponse.error(
      res,
      400,
      'The captcha expired or was already used, try again'
    )
  }
  return next()
}

module.exports = { requireTurnstile }
