const router = require('express').Router()
const log = require('../../../utils/logHandler')
const { requireRole } = require('../../../utils/authUtils')
const passport = require('../../../utils/passport')
const { OAUTH_PROVIDERS, BASE_PATH } = /** @type {any} */ (
  require('../../../config')
)
const sendResponse = require('../../../utils/resUtils')
const { getHostUrl } = require('../../../utils/urlUtils')
const { cacheControl } = require('../../../utils/cacheControl')
const {
  createOAuthState,
  consumeOAuthState,
} = require('../../../utils/authUtils')

/**
 * @typedef {object} OAuthAccount
 * @property {string} [id]
 * @property {string} [username]
 * @property {string} [email]
 * @property {string} [avatar]
 */

/**
 * @typedef {object} AuthenticatedUser
 * @property {string} [uuid]
 * @property {string} id
 * @property {string} username
 * @property {string} [password]
 * @property {Record<string, OAuthAccount | undefined>} [oauth]
 * @property {() => Promise<unknown>} save
 */

/** @param {unknown} provider @returns {provider is string} */
function isAllowedProvider(provider) {
  return typeof provider === 'string' && OAUTH_PROVIDERS.includes(provider)
}

router.get('/', cacheControl('publicStatic'), async (req, res) => {
  const baseURL = (await getHostUrl(req)) + '/api'
  return sendResponse(res, 200).json({
    urls: {
      callback: baseURL + '/auth/provider/callback/:provider',
      login: baseURL + '/auth/provider/login/:provider',
      link: baseURL + '/auth/provider/link/:provider',
      unlink: baseURL + '/auth/provider/unlink/:provider',
    },
  })
})

router.get(
  ['/callback/:provider', '/callback/:provider/'],
  cacheControl('noStore'),
  async (req, res, next) => {
    const provider = req.params.provider
    if (!isAllowedProvider(provider)) {
      log.debug('Provider mismatch:', provider)
      return sendResponse.error(res, 400, 'Invalid provider')
    }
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
              return res.status(500).send('Session initialization failed')
            }
            const session = req.session
            session.uuid = sessionUuid
            return session.save((saveErr) => {
              if (saveErr) {
                log.error('Failed to persist OAuth session:', saveErr)
                return res.status(500).send('Failed to save session')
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
  async (req, res, next) => {
    const provider = req.params.provider
    if (!isAllowedProvider(provider)) {
      log.debug('Provider mismatch:', provider)
      return sendResponse.error(res, 400, 'Invalid provider')
    }
    try {
      const state = await createOAuthState(req, {
        provider,
        action: 'login',
      })
      const options =
        provider === 'github'
          ? { scope: ['user:email'], state }
          : { scope: ['identify', 'email'], state }
      passport.authenticate(provider, options)(req, res, next)
    } catch (error) {
      log.error('Failed to authenticate OAuth:', error)
      return sendResponse.error(res, 500, 'Failed to authenticate OAuth')
    }
  }
)

router.get(
  ['/link/:provider', '/link/:provider/'],
  cacheControl('noStore'),
  requireRole('user'),
  async (req, res, next) => {
    const provider = req.params.provider
    if (!isAllowedProvider(provider)) {
      log.debug('Provider mismatch:', provider)
      return sendResponse.error(res, 400, 'Invalid provider')
    }
    const currentUser = /** @type {AuthenticatedUser} */ (
      /** @type {unknown} */ (req.user)
    )
    if (currentUser.oauth?.[provider]?.id) {
      log.debug('Provider already linked')
      return sendResponse.error(res, 400, 'Provider already linked')
    }
    try {
      const state = await createOAuthState(req, {
        provider,
        action: 'link',
        userId: currentUser.uuid,
      })
      const options =
        provider === 'github'
          ? { scope: ['user:email'], state }
          : { scope: ['identify', 'email'], state }
      passport.authenticate(provider, options)(req, res, next)
    } catch (error) {
      log.error('Failed to authenticate OAuth:', error)
      return sendResponse.error(res, 500, 'Failed to authenticate OAuth')
    }
  }
)

router.delete(
  ['/link/:provider', '/link/:provider/'],
  cacheControl('noStore'),
  requireRole('user'),
  async (req, res) => {
    const provider = req.params.provider
    if (!isAllowedProvider(provider)) {
      log.debug('Provider mismatch:', provider)
      return sendResponse.error(res, 400, 'Invalid provider')
    }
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
