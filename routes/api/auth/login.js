const router = require('express').Router()
const log = require('../../../utils/logHandler')
const validator = require('validator')
const { COOKIE_MAX_AGE } = /** @type {any} */ (require('../../../config'))
const sendResponse = require('../../../utils/resUtils')
const {
  checkPassword,
  findAccount,
  loginFailureLimit,
  rejectLogin,
} = require('../../../utils/authUtils')
const {
  getRequestIp,
  getRequestUserAgent,
  requireText,
} = require('../../../utils/requestUtils')
const { cacheControl } = require('../../../utils/cacheControl')
const { requireTurnstile } = require('../../../utils/turnstile')

router.post(
  '/',
  // first, the failure limit already looks the account up
  requireText('username', 'email', 'password'),
  requireTurnstile,
  loginFailureLimit
)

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
  // runs even without a user, and before the status, which only the owner may see
  const match = await checkPassword(password, user?.password)
  if (!user || !match) {
    if (!user) log.warn('User not found:', username, email)
    else if (!user.password) log.warn('No password set:', username, email)
    else log.warn('Password mismatch:', username, email)
    return rejectLogin(res)
  }
  if (user.status === 'inactive' || user.status === 'banned') {
    log.warn('Blocked inactive or banned login attempt:', user.username)
    return sendResponse.error(res, 403, 'Account is inactive or banned')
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
