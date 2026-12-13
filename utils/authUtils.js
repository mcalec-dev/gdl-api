const crypto = require('node:crypto')
const log = require('./logHandler')
const User = require('../models/User')
const { countActiveSessions: countStoreSessions } = require('./sessionStore')

const OAUTH_STATE_TTL_MS = 5 * 60 * 1000
const OAUTH_STATE_CLEANUP_INTERVAL_MS = 60 * 1000
const MAX_OAUTH_STATE_RECORDS = 10000
const oauthStateStore = new Map()

/**
 * @typedef {object} OAuthStateRecord
 * @property {string} token
 * @property {string} sessionId
 * @property {string} provider
 * @property {'login' | 'link'} action
 * @property {string} [userId]
 * @property {number} createdAt
 * @property {number} expiresAt
 * @property {boolean} used
 */

function purgeExpiredOAuthStates() {
  const now = Date.now()
  for (const [token, record] of oauthStateStore) {
    if (record.expiresAt <= now) oauthStateStore.delete(token)
  }
}

setInterval(purgeExpiredOAuthStates, OAUTH_STATE_CLEANUP_INTERVAL_MS).unref()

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

/** @param {{sessionId: string, provider: string, action?: 'login'|'link', userId?: string, expiresInMs?: number}} input */
function createOAuthState({
  sessionId,
  provider,
  action = 'login',
  userId,
  expiresInMs = OAUTH_STATE_TTL_MS,
}) {
  if (!sessionId || !provider || !['login', 'link'].includes(action)) {
    throw new TypeError('Invalid OAuth state parameters')
  }
  const token = crypto.randomBytes(32).toString('hex')
  const now = Date.now()
  const record = {
    token,
    sessionId,
    provider,
    action,
    userId,
    createdAt: now,
    expiresAt: now + expiresInMs,
    used: false,
  }
  while (oauthStateStore.size >= MAX_OAUTH_STATE_RECORDS) {
    const oldestToken = oauthStateStore.keys().next().value
    if (!oldestToken) break
    oauthStateStore.delete(oldestToken)
  }
  oauthStateStore.set(token, record)
  return token
}

/** @param {{sessionId: string, provider: string, state?: string, action?: 'login'|'link', expectedUserId?: string}} input */
function consumeOAuthState({
  sessionId,
  provider,
  state,
  action = 'login',
  expectedUserId,
}) {
  if (!state || typeof state !== 'string') return null
  const record = oauthStateStore.get(state)
  if (!record) return null
  if (record.expiresAt <= Date.now()) {
    oauthStateStore.delete(state)
    return null
  }
  if (record.sessionId !== sessionId) return null
  if (record.provider !== provider) return null
  if (record.action !== action) return null
  if (record.used) return null
  if (typeof expectedUserId === 'string' && record.userId !== expectedUserId) {
    oauthStateStore.delete(state)
    return null
  }
  record.used = true
  oauthStateStore.delete(state)
  return {
    token: record.token,
    sessionId: record.sessionId,
    provider: record.provider,
    action: record.action,
    userId: record.userId,
  }
}

/** @param {import('express').Response} res @param {number} status @param {string} message */
function sendAuthError(res, status, message) {
  return res.status(status).json({
    message,
    status,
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
      return sendAuthError(res, 401, 'Unauthorized')
    }
    if (userHasRole(req.user, role)) {
      log.debug(`${reqAny.user?.username || 'unknown'} has role(s):`, role)
      return next()
    }
    log.warn(
      `${reqAny.user?.username || 'unknown'}, doesn't have role(s):`,
      role
    )
    return sendAuthError(res, 403, 'Forbidden')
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
    return sendAuthError(res, 403, 'Forbidden')
  }
}

/** @type {import('express').RequestHandler} */
function requireAuth(req, res, next) {
  const reqAny = /** @type {any} */ (req)
  if (!req.isAuthenticated()) {
    log.warn('Unauthorized access attempt: user not authenticated via passport')
    return sendAuthError(res, 401, 'Unauthorized')
  }
  if (!req.user) {
    log.warn('Unauthorized access attempt: no user object in request')
    return sendAuthError(res, 401, 'Unauthorized')
  }
  if (!req.session) {
    log.warn(
      'Unauthorized access attempt: no session found for user:',
      reqAny.user?.username || 'unknown'
    )
    return sendAuthError(res, 401, 'Unauthorized')
  }
  if (
    reqAny.session?.expires &&
    new Date(reqAny.session.expires) < new Date()
  ) {
    log.warn('Session expired for user:', reqAny.user?.username || 'unknown')
    return sendAuthError(res, 401, 'Unauthorized')
  }
  log.debug(
    'User,',
    reqAny.user?.username || 'unknown',
    'authenticated with valid session'
  )
  return next()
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
    let isActive = false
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
          projection: { _id: 1 },
        }
      )
      isActive = Boolean(activeUser)
    }
    if (isActive) {
      return next()
    }
    const rejectSession = () => {
      res.clearCookie('connect.sid', { path: '/' })
      return res.status(401).json({
        status: 401,
        message: 'Session expired or revoked',
      })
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
  requireRole,
  requireAnyRole,
  requireAuth,
  enforceActiveSession,
  countActiveSessions,
  serializePublicUser,
  createOAuthState,
  consumeOAuthState,
}
