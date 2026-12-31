const router = require('express').Router()
const User = require('../../../models/User')
const bcrypt = require('bcrypt')
const log = require('../../../utils/logHandler')
const validator = require('validator')
const { COOKIE_MAX_AGE, LOGIN_FAILURE_MAX, LOGIN_FAILURE_WINDOW } =
  /** @type {any} */ (require('../../../config'))
const { createRateLimit } = require('../../../utils/rateLimit')
const sendResponse = require('../../../utils/resUtils')
const {
  getRequestIp,
  getRequestUserAgent,
} = require('../../../utils/requestUtils')
const { cacheControl } = require('../../../utils/cacheControl')
const { requireTurnstile } = require('../../../utils/turnstile')

// the same for every failed login, so it doesn't reveal which accounts exist
const INVALID_LOGIN = 'Invalid username or password'

/** @param {string} [username] @param {string} [email] */
function findAccount(username, email) {
  if (email) return User.findOne({ email: { $eq: email } })
  return User.findOne({ username: { $eq: username } })
}

/** @param {import('express').Response} res */
function rejectLogin(res) {
  res.locals.wrongCredentials = true
  return sendResponse.error(res, 400, INVALID_LOGIN)
}

// counted per account, so changing address doesn't give more guesses
const failureLimit = createRateLimit({
  windowMs: LOGIN_FAILURE_WINDOW,
  limit: LOGIN_FAILURE_MAX,
  message: 'Too many failed logins for this account, try again later',
  skipSuccessfulRequests: true,
  requestWasSuccessful: (req, res) => !res.locals.wrongCredentials,
  skip: (req) => !req.body?.username && !req.body?.email,
  keyGenerator: async (req) => {
    const { username, email } = req.body
    const user = await findAccount(username, email)
    // unknown names are limited too, or the limit would show which exist
    return user ? `user:${user.uuid}` : `name:${email || username}`
  },
})

router.post('/', requireTurnstile, failureLimit)

router.post('/', cacheControl('noStore'), async (req, res) => {
  if (req.isAuthenticated && req.isAuthenticated()) {
    log.info('User already logged in:', /** @type {any} */ (req.user)?.username)
    return sendResponse.error(res, 403, 'Already logged in')
  }
  if (!req.body) {
    return sendResponse.error(res, 415, 'Request body must be JSON')
  }
  const { username, email, password } = req.body
  if ((!username && !email) || !password) {
    log.warn('Username/email or password was not provided')
    return sendResponse.error(
      res,
      400,
      'Username/email and password are required'
    )
  }
  if (email && !validator.isEmail(email)) {
    log.warn('Invalid email format:', email)
    return sendResponse.error(res, 400, 'Invalid email format')
  }
  const user = await findAccount(username, email)
  if (!user) {
    log.warn('User not found:', username, email)
    return rejectLogin(res)
  }
  if (!user.password) {
    log.warn('No password set for user:', username, email)
    return rejectLogin(res)
  }
  if (user.status === 'inactive' || user.status === 'banned') {
    log.warn('Blocked inactive or banned login attempt:', user.username)
    return sendResponse.error(res, 403, 'Account is inactive or banned')
  }
  const match = await bcrypt.compare(password, user.password)
  if (!match) {
    log.warn('Password mismatch:', username, email)
    return rejectLogin(res)
  }
  try {
    const uuid = require('uuid').v4()
    req.login(user, async (err) => {
      if (err) {
        log.error('Error during req.login:', err)
        return sendResponse.error(res, 500, 'Failed to login')
      }
      try {
        user.sessions = user.sessions || []
        const now = new Date()
        user.sessions.push({
          uuid,
          created: now,
          modified: now,
          expires: new Date(now.getTime() + COOKIE_MAX_AGE),
          ip: String(getRequestIp(req)),
          useragent: String(getRequestUserAgent(req)),
        })
        await user.save()
        const session = req.session
        session.uuid = uuid
        session.save((saveErr) => {
          if (saveErr) {
            log.error('Error saving session after login:', saveErr)
            return sendResponse.error(res, 500, 'Failed to save session')
          }
          log.info('User logged in:', user.username)
          return sendResponse(res, 204)
        })
      } catch (error) {
        log.error('Failed to login a user (post-login):', error)
        return sendResponse.error(res, 500, 'Failed to login')
      }
    })
  } catch (error) {
    log.error('Failed to login a user:', error)
    return sendResponse.error(res, 500, 'Failed to login')
  }
})

module.exports = router
