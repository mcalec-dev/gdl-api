const router = require('express').Router()
const log = require('../../../utils/logHandler')
const { requireRole, consumeOAuthState } = require('../../../utils/authUtils')
const passport = require('../../../utils/passport')
const { OAUTH_PROVIDERS, BASE_PATH, TURNSTILE_ENABLED } = /** @type {any} */ (
  require('../../../config')
)
const sendResponse = require('../../../utils/resUtils')
const { createApiUrl } = require('../../../utils/urlUtils')
const { cacheControl } = require('../../../utils/cacheControl')
const { requireTurnstile } = require('../../../utils/turnstile')

/** @import { AuthenticatedUser } from '../../../utils/types' */

/** @type {Record<string, string[]>} */
const PROVIDER_SCOPES = {
  github: ['user:email'],
  discord: ['identify', 'email'],
}

// not router.param, that runs before requireRole and would answer 400 to
// visitors who should get a 401
/** @type {import('express').RequestHandler} */
function requireProvider(req, res, next) {
  if (OAUTH_PROVIDERS.includes(req.params.provider)) return next()
  log.debug('Provider mismatch:', req.params.provider)
  return sendResponse.error(res, 400, 'Invalid provider')
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {{provider: string, action: 'login' | 'link', userId?: string}} input
 */
function startOAuth(req, res, input) {
  // oauthStateStore in utils/passport.js turns the input into the real state
  const options = /** @type {any} */ ({
    scope: PROVIDER_SCOPES[input.provider],
    state: input,
  })
  passport.authenticate(input.provider, options)(
    req,
    res,
    (/** @type {unknown} */ error) => {
      log.error('Failed to authenticate OAuth:', error)
      return sendResponse.error(res, 500, 'Failed to authenticate OAuth')
    }
  )
}

router.get('/', cacheControl('publicStatic'), async (req, res) => {
  const apiUrl = await createApiUrl(req)
  return sendResponse(res, 200).json({
    urls: {
      callback: apiUrl('/auth/provider/callback/:provider'),
      login: apiUrl('/auth/provider/login/:provider'),
      link: apiUrl('/auth/provider/link/:provider'),
      unlink: apiUrl('/auth/provider/unlink/:provider'),
    },
  })
})

router.get(
  ['/callback/:provider', '/callback/:provider/'],
  cacheControl('noStore'),
  requireProvider,
  async (req, res, next) => {
    const provider = String(req.params.provider)
    const oauthState = await consumeOAuthState(req, provider)
    if (!oauthState) {
      log.warn('Rejected OAuth callback for provider:', provider)
      return res.redirect(302, `${BASE_PATH}/`)
    }
    req.oauthState = oauthState
    passport.authenticate(
      provider,
      /** @param {unknown} err @param {AuthenticatedUser | false | null} oauthUser */
      async (err, oauthUser) => {
        if (err) {
          log.error('OAuth error:', err)
          return res.redirect(302, `${BASE_PATH}/`)
        }
        if (!oauthUser) {
          log.debug('No OAuth user returned')
          return res.redirect(302, `${BASE_PATH}/`)
        }
        try {
          const currentUser = /** @type {AuthenticatedUser | undefined} */ (
            /** @type {unknown} */ (req.user)
          )
          if (currentUser && oauthUser.id === currentUser.id) {
            if (!currentUser.oauth) currentUser.oauth = {}
            currentUser.oauth[provider] = oauthUser.oauth?.[provider]
            await currentUser.save()
            return res.redirect(302, `${BASE_PATH}/dashboard/`)
          }
          req.login(oauthUser, (loginErr) => {
            if (loginErr) {
              log.error('Error logging in after OAuth:', loginErr)
              return res.redirect(302, `${BASE_PATH}/`)
            }
            const sessionUuid = req.oauthSessionUuid
            if (!sessionUuid || !req.session) {
              log.error('OAuth session UUID was not initialized')
              return sendResponse.error(
                res,
                500,
                'Session initialization failed'
              )
            }
            const session = req.session
            session.uuid = sessionUuid
            return session.save((saveErr) => {
              if (saveErr) {
                log.error('Failed to persist OAuth session:', saveErr)
                return sendResponse.error(res, 500, 'Failed to save session')
              }
              return res.redirect(302, `${BASE_PATH}/dashboard/`)
            })
          })
        } catch (error) {
          log.error('Callback processing error:', error)
          return res.redirect(302, `${BASE_PATH}/`)
        }
      }
    )(req, res, next)
  }
)

router.get(
  ['/login/:provider', '/login/:provider/'],
  cacheControl('noStore'),
  requireProvider,
  (req, res) => {
    // a link can't send a token, so the visitor has to use the login page
    if (TURNSTILE_ENABLED) return res.redirect(302, `${BASE_PATH}/login/`)
    return startOAuth(req, res, {
      provider: String(req.params.provider),
      action: 'login',
    })
  }
)

router.post(
  ['/login/:provider', '/login/:provider/'],
  cacheControl('noStore'),
  requireProvider,
  requireTurnstile,
  (req, res) =>
    startOAuth(req, res, {
      provider: String(req.params.provider),
      action: 'login',
    })
)

router.get(
  ['/link/:provider', '/link/:provider/'],
  cacheControl('noStore'),
  requireRole('user'),
  requireProvider,
  async (req, res) => {
    const provider = String(req.params.provider)
    const currentUser = /** @type {AuthenticatedUser} */ (
      /** @type {unknown} */ (req.user)
    )
    if (currentUser.oauth?.[provider]?.id) {
      log.debug('Provider already linked')
      return sendResponse.error(res, 400, 'Provider already linked')
    }
    return startOAuth(req, res, {
      provider,
      action: 'link',
      userId: currentUser.uuid,
    })
  }
)

router.delete(
  ['/link/:provider', '/link/:provider/'],
  cacheControl('noStore'),
  requireRole('user'),
  requireProvider,
  async (req, res) => {
    const provider = String(req.params.provider)
    try {
      const currentUser = /** @type {AuthenticatedUser} */ (
        /** @type {unknown} */ (req.user)
      )
      if (!currentUser.oauth?.[provider]?.id) {
        log.debug('No provider found')
        return sendResponse.error(res, 400, 'Provider not linked')
      }
      const hasPassword = !!currentUser.password
      const otherOAuthProviders = Object.keys(currentUser.oauth || {}).filter(
        (p) => p !== provider && currentUser.oauth?.[p]?.id
      )
      if (!hasPassword && otherOAuthProviders.length === 0) {
        return sendResponse.error(
          res,
          400,
          'Cannot unlink the only authentication method'
        )
      }
      if (!currentUser.oauth) currentUser.oauth = {}
      delete currentUser.oauth[provider]
      if (Object.keys(currentUser.oauth).length === 0) {
        currentUser.oauth = undefined
      }
      await currentUser.save()
      return sendResponse(res, 204)
    } catch (error) {
      log.error('Error unlinking provider:', error)
      return sendResponse.error(res, 500, 'Failed to unlink provider')
    }
  }
)

router.get(
  ['/unlink/:provider', '/unlink/:provider/'],
  cacheControl('noStore'),
  requireRole('user'),
  async (req, res) => {
    return sendResponse.error(
      res,
      410,
      'Provider unlinking requires DELETE /api/auth/provider/link/:provider'
    )
  }
)

module.exports = router
