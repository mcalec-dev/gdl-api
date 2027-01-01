const router = require('express').Router()
const User = require('../../../models/User')
const log = require('../../../utils/logHandler')
const validator = require('validator')
const { COOKIE_MAX_AGE } = /** @type {any} */ (require('../../../config'))
const sendResponse = require('../../../utils/resUtils')
const { hashPassword, passwordProblem } = require('../../../utils/authUtils')
const {
  getRequestIp,
  getRequestUserAgent,
  requireText,
} = require('../../../utils/requestUtils')
const { cacheControl } = require('../../../utils/cacheControl')
const { requireTurnstile } = require('../../../utils/turnstile')

router.post('/', requireText('username', 'email', 'password'), requireTurnstile)

router.post('/', cacheControl('noStore'), async (req, res) => {
  if (!req.body) {
    return sendResponse.error(res, 415, 'Request body must be JSON')
  }
  const { username, email, password } = req.body
  if (!username || !password) {
    log.debug('Username or password not provided')
    return sendResponse.error(res, 400, 'Username and password are required')
  }
  const problem = passwordProblem(password)
  if (problem) {
    log.debug('Password rejected:', problem)
    return sendResponse.error(res, 400, problem)
  }
  const registeredEmail = email || undefined
  if (registeredEmail && !validator.isEmail(registeredEmail)) {
    log.debug('Invalid email format:', email)
    return sendResponse.error(res, 400, 'Invalid email format')
  }
  const existingUser = await User.findOne({
    $or: [
      { username: { $eq: username } },
      ...(registeredEmail ? [{ email: { $eq: registeredEmail } }] : []),
    ],
  })
  if (existingUser) {
    log.warn(
      'Username or email already exists:',
      existingUser.username,
      existingUser.email
    )
    return sendResponse.error(res, 409, 'Username or email already exists')
  }
  const hash = await hashPassword(password)
  const uuid = require('uuid').v4()
  const user = await User.create({
    username,
    email: registeredEmail,
    password: hash,
    uuid,
    created: new Date(),
    roles: ['user'],
  })
  try {
    const uuid = require('uuid').v4()
    req.login(user, async (err) => {
      if (err) {
        log.error('Error during req.login after registration:', err)
        return sendResponse.error(res, 500, 'Internal Server Error')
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
            log.error('Error saving session after registration login:', saveErr)
            return sendResponse(
              res,
              500,
              'Error saving session after registration login'
            )
          }
          log.info('Login after registration succeeded:', user.username)
          return sendResponse(res, 204)
        })
      } catch (error) {
        log.error(
          'Failed to login user after registration (post-login):',
          error
        )
        return sendResponse.error(
          res,
          500,
          'Error during post-login session handling'
        )
      }
    })
  } catch (error) {
    log.error('Failed to login user after registration:', error)
    return sendResponse.error(res, 500, 'Error during registration login')
  }
})

module.exports = router
