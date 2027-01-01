const crypto = require('node:crypto')
const bcrypt = require('bcrypt')
const log = require('./logHandler')
const User = require('../models/User')
const sendResponse = require('./resUtils')
const {
  countActiveSessions: countStoreSessions,
  getCookieMaxAgeMs,
  getSessionRefreshMs,
} = require('./sessionStore')
const { createRateLimit } = require('./rateLimit')
const { LOGIN_FAILURE_MAX, LOGIN_FAILURE_WINDOW } = /** @type {any} */ (
  require('../config')
)

const OAUTH_STATE_TTL_MS = 5 * 60 * 1000
// the same for every failed login, so it doesn't reveal which accounts exist
const INVALID_LOGIN = 'Invalid username or password'
const PASSWORD_ROUNDS = 10
// NIST SP 800-63B's minimum when a password is the only factor
const PASSWORD_MIN_LENGTH = 15
// bcrypt silently ignores anything after this
const PASSWORD_MAX_BYTES = 72
// stands in when there is no password to check, so every failure takes as long
const NO_PASSWORD_HASH = bcrypt.hashSync(crypto.randomUUID(), PASSWORD_ROUNDS)

/** @param {string} password */
function fitsBcrypt(password) {
  return Buffer.byteLength(password) <= PASSWORD_MAX_BYTES
}

/**
 * @param {string} password a new password
 * @returns {string | null} why it can't be used
 */
function passwordProblem(password) {
  // by code point, so an emoji counts as one character
  if ([...password].length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters`
  }
  if (!fitsBcrypt(password)) {
    return `Password must be at most ${PASSWORD_MAX_BYTES} bytes, accented letters and emoji use more than one`
  }
  return null
}

/** @param {string} password */
function hashPassword(password) {
  return bcrypt.hash(password, PASSWORD_ROUNDS)
}

/**
 * @param {string} password
 * @param {string | null} [hash] the account's, if it has one
 */
async function checkPassword(password, hash) {
  const match = await bcrypt.compare(password, hash || NO_PASSWORD_HASH)
  // a longer password would match on its first bytes alone
  return Boolean(hash) && match && fitsBcrypt(password)
}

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
const loginFailureLimit = createRateLimit({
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

/** @param {any} user */
function serializePublicUser(user) {
  if (!user || typeof user !== 'object') return null
  const safeRoles = Array.isArray(user.roles) ? [...user.roles] : []
  const safeStatus =
    typeof user.status === 'string' && user.status ? user.status : 'active'
  return {
    uuid: typeof user.uuid === 'string' ? user.uuid : undefined,
    username: typeof user.username === 'string' ? user.username : undefined,
    roles: safeRoles,
    status: safeStatus,
  }
}

/**
 * Creates a single use state and saves it in the visitor's session.
 *
 * @param {import('express').Request} req
 * @param {{provider: string, action: 'login' | 'link', userId?: string}} input
 * @param {string} codeVerifier PKCE secret, sent when the code is exchanged
 * @returns {Promise<string>}
 */
async function createOAuthState(
  req,
  { provider, action, userId },
  codeVerifier
) {
  const state = crypto.randomBytes(32).toString('hex')
  // visitors who never finish logging in should not leave long lived sessions
  if (!req.user) req.session.cookie.maxAge = OAUTH_STATE_TTL_MS
  req.session.oauthState = {
    state,
    provider,
    action,
    userId,
    codeVerifier,
    expiresAt: Date.now() + OAUTH_STATE_TTL_MS,
  }
  await saveSession(req)
  return state
}

/**
 * Checks the callback state against the session and removes it so it cannot be
 * used again.
 *
 * @param {import('express').Request} req
 * @param {string} provider
 * @returns {Promise<import('express-session').OAuthState | null>}
 */
async function consumeOAuthState(req, provider) {
  const record = req.session?.oauthState
  if (!record || req.query.state !== record.state) return null
  delete req.session.oauthState
  await saveSession(req)
  if (record.provider !== provider || record.expiresAt <= Date.now()) {
    return null
  }
  return record
}

/**
 * @param {import('express').Request} req
 * @returns {Promise<void>}
 */
function saveSession(req) {
  return new Promise((resolve, reject) => {
    req.session.save((error) => (error ? reject(error) : resolve()))
  })
}

/** @param {any} user @param {string} role */
function userHasRole(user, role) {
  return Boolean(user && Array.isArray(user.roles) && user.roles.includes(role))
}

/** @param {string} role */
function requireRole(role) {
  if (!role) {
    throw new Error('Role is required for requireRole middleware')
  }
  /** @type {import('express').RequestHandler} */
  return (req, res, next) => {
    const reqAny = /** @type {any} */ (req)
    if (!req.user || !req.isAuthenticated()) {
      log.warn('Unauthorized access attempt')
      return sendResponse(res, 401, 'Unauthorized')
    }
    if (userHasRole(req.user, role)) {
      log.debug(`${reqAny.user?.username || 'unknown'} has role(s):`, role)
      return next()
    }
    log.warn(
      `${reqAny.user?.username || 'unknown'}, doesn't have role(s):`,
      role
    )
    return sendResponse(res, 403, 'Forbidden')
  }
}

/** @param {string[]} roles */
function requireAnyRole(roles) {
  const requiredRoles = Array.isArray(roles) ? roles : []
  /** @type {import('express').RequestHandler} */
  return (req, res, next) => {
    const reqAny = /** @type {any} */ (req)
    if (
      req.isAuthenticated() &&
      req.user &&
      Array.isArray(reqAny.user?.roles) &&
      requiredRoles.some((r) => reqAny.user.roles.includes(r))
    ) {
      return next()
    }
    log.warn('User does not have any of the roles:' + requiredRoles.join(','))
    return sendResponse(res, 403, 'Forbidden')
  }
}

/** @type {import('express').RequestHandler} */
function requireAuth(req, res, next) {
  const reqAny = /** @type {any} */ (req)
  if (!req.isAuthenticated()) {
    log.warn('Unauthorized access attempt: user not authenticated via passport')
    return sendResponse(res, 401, 'Unauthorized')
  }
  if (!req.user) {
    log.warn('Unauthorized access attempt: no user object in request')
    return sendResponse(res, 401, 'Unauthorized')
  }
  if (!req.session) {
    log.warn(
      'Unauthorized access attempt: no session found for user:',
      reqAny.user?.username || 'unknown'
    )
    return sendResponse(res, 401, 'Unauthorized')
  }
  if (
    reqAny.session?.expires &&
    new Date(reqAny.session.expires) < new Date()
  ) {
    log.warn('Session expired for user:', reqAny.user?.username || 'unknown')
    return sendResponse(res, 401, 'Unauthorized')
  }
  log.debug(
    'User,',
    reqAny.user?.username || 'unknown',
    'authenticated with valid session'
  )
  return next()
}

/**
 * Moves a session's stored expiry along with its rolling cookie.
 *
 * @param {string} userUuid
 * @param {{ uuid: string, expires: Date }} session
 */
async function extendSession(userUuid, session) {
  const now = Date.now()
  const expires = now + getCookieMaxAgeMs()
  // not on every request, each extension is a write
  if (expires - session.expires.getTime() < getSessionRefreshMs()) return
  try {
    await User.updateOne(
      { uuid: { $eq: userUuid }, 'sessions.uuid': { $eq: session.uuid } },
      {
        $set: {
          'sessions.$.expires': new Date(expires),
          'sessions.$.modified': new Date(now),
        },
      }
    )
  } catch (error) {
    // the session is still valid, so the request goes on
    log.warn('Failed to extend a session:', error)
  }
}

/**
 * @type {import('express').RequestHandler}
 */
async function enforceActiveSession(req, res, next) {
  if (!req.isAuthenticated?.()) {
    return next()
  }
  const user = /** @type {any} */ (req.user)
  const sessionData = /** @type {any} */ (req.session)
  const userUuid = user?.uuid
  const sessionUuid = sessionData?.uuid
  try {
    if (userUuid && sessionUuid) {
      const activeUser = await User.collection.findOne(
        {
          uuid: String(userUuid),
          status: { $nin: ['inactive', 'banned'] },
          sessions: {
            $elemMatch: {
              uuid: String(sessionUuid),
              expires: { $gt: new Date() },
            },
          },
        },
        {
          projection: { _id: 1, 'sessions.$': 1 },
        }
      )
      if (activeUser) {
        await extendSession(String(userUuid), activeUser.sessions[0])
        return next()
      }
    }
    const rejectSession = () => {
      res.clearCookie('connect.sid', { path: '/' })
      return sendResponse(res, 401, 'Session expired or revoked')
    }
    if (!req.session) {
      return rejectSession()
    }
    return req.session.destroy((error) => {
      if (error) {
        return next(error)
      }
      return rejectSession()
    })
  } catch (error) {
    log.error('Failed to validate active session:', error)
    return next(error)
  }
}

async function countActiveSessions() {
  return countStoreSessions()
}

module.exports = {
  userHasRole,
  requireRole,
  requireAnyRole,
  requireAuth,
  enforceActiveSession,
  countActiveSessions,
  serializePublicUser,
  createOAuthState,
  consumeOAuthState,
  findAccount,
  PASSWORD_MIN_LENGTH,
  passwordProblem,
  hashPassword,
  checkPassword,
  rejectLogin,
  loginFailureLimit,
}
