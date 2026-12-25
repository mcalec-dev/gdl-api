const bcrypt = require('bcrypt')
const passport = require('passport')
const uuidv4 = require('uuid').v4
const User = require('../models/User')
const log = require('./logHandler')
const { getRequestIp, getRequestUserAgent } = require('./requestUtils')
const { createOAuthState } = require('./authUtils')
const config = /** @type {any} */ (require('../config'))
const HOST = typeof config.HOST === 'string' ? config.HOST : ''
const BASE_PATH = typeof config.BASE_PATH === 'string' ? config.BASE_PATH : ''
const SESSION_MAX_AGE =
  typeof config.COOKIE_MAX_AGE === 'number'
    ? config.COOKIE_MAX_AGE
    : 30 * 24 * 60 * 60 * 1000
const LocalStrategy = require('passport-local').Strategy
const GitHubStrategy = require('passport-github2').Strategy
const DiscordStrategy = require('passport-discord-auth').Strategy

/** @param {import('express').Request | undefined} req */
function createSessionMetadata(req) {
  const now = new Date()
  return {
    created: now,
    modified: now,
    expires: new Date(now.getTime() + SESSION_MAX_AGE),
    ip: req ? String(getRequestIp(req)) : '',
    useragent: req ? getRequestUserAgent(req) : '',
  }
}

/** @param {any} user @param {(error: any, id?: string) => void} done */
passport.serializeUser((user, done) => {
  log.debug('Serializing user:', /** @type {any} */ (user).username)
  return done(null, String(/** @type {any} */ (user).uuid))
})

/** @param {string} uuid @param {(error: any, user?: any) => void} done */
passport.deserializeUser(async (uuid, done) => {
  try {
    const user = await User.findOne({ uuid })
    if (!user) {
      log.debug('User not found during deserialization:', uuid)
      return done(null, false)
    }
    log.debug('Deserialized user:', user.username)
    return done(null, user)
  } catch (error) {
    log.error('Error deserializing user:', error)
    return done(error)
  }
})

/** @param {any} user @param {(error: any, user?: any, info?: any) => void} done */
function rejectInactiveAccount(user, done) {
  if (!user || !(user.status === 'inactive' || user.status === 'banned')) {
    return false
  }
  return done(null, false, { message: 'Account is inactive or banned.' })
}

passport.use(
  new LocalStrategy(
    /** @param {string} username @param {string} password @param {(error: any, user?: any, info?: any) => void} done */
    async (username, password, done) => {
      try {
        const user = await User.findOne({ username: { $eq: username } })
        if (!user) return done(null, false, { message: 'Incorrect username.' })
        if (!user.password)
          return done(null, false, { message: 'No password set.' })
        if (rejectInactiveAccount(user, done)) return undefined
        const match = await bcrypt.compare(password, user.password)
        if (!match) return done(null, false, { message: 'Incorrect password.' })
        log.debug('Local user authenticated successfully:', user.username)
        return done(null, user)
      } catch (error) {
        log.error('Error in local strategy:', error)
        return done(error)
      }
    }
  )
)

/** @param {string} baseUsername */
async function ensureUniqueUsername(baseUsername) {
  const candidate = String(baseUsername || 'user').trim() || 'user'
  let username = candidate
  let counter = 1
  while (await User.exists({ username })) {
    username = `${candidate}-${counter}`
    counter += 1
  }
  return username
}

/**
 * @param {any} req
 * @param {any} profile
 * @param {string} provider
 * @param {(error: any, user?: any, info?: any) => void} done
 * @param {string} [providerKey]
 */
async function applyOAuthLogin(req, profile, provider, done, providerKey) {
  // set by the callback route once the state has been checked
  if (!req.oauthState) {
    return done(new Error('Missing OAuth state'))
  }
  const { action, userId: expectedUserId } = req.oauthState

  const uuid = uuidv4()
  req.oauthSessionUuid = uuid
  const session = { uuid, ...createSessionMetadata(req) }
  const email = profile.email || (profile.emails && profile.emails[0]?.value)
  const username =
    profile.username ||
    profile.displayName ||
    profile.login ||
    `user-${profile.id}`
  const avatar =
    provider === 'discord' && profile.avatar
      ? `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}`
      : profile._json?.avatar_url

  if (action === 'link') {
    const currentUser = req.user && req.isAuthenticated ? req.user : null
    if (!currentUser || currentUser.uuid !== expectedUserId) {
      return done(
        new Error('OAuth linking attempted against the wrong account')
      )
    }
    const existingProviderOwner = await User.findOne({
      [`oauth.${provider}.id`]: String(profile.id),
    })
    if (
      existingProviderOwner &&
      existingProviderOwner.uuid !== currentUser.uuid
    ) {
      return done(new Error('OAuth provider already linked to another account'))
    }
    currentUser.oauth = currentUser.oauth || {}
    currentUser.oauth[provider] = {
      id: String(profile.id),
      username,
      email,
      avatar,
    }
    if (!currentUser.email && email) currentUser.email = email
    currentUser.sessions = currentUser.sessions || []
    currentUser.sessions.push(session)
    await currentUser.save()
    if (req?.session) {
      req.session.uuid = uuid
    }
    return done(null, currentUser)
  }

  let user = await User.findOne({
    [`oauth.${provider}.id`]: String(profile.id),
  })
  if (!user && providerKey) {
    user = await User.findOne({ [providerKey]: String(profile.id) })
  }
  if (user) {
    if (rejectInactiveAccount(user, done)) return undefined
    const providerRecord = /** @type {Record<string, any>} */ (user.oauth || {})
    providerRecord[provider] = {
      id: String(profile.id),
      username,
      email,
      avatar,
    }
    user.oauth = providerRecord
    if (!user.email && email) user.email = email
    user.sessions = user.sessions || []
    user.sessions.push(session)
    await user.save()
    if (req?.session) {
      req.session.uuid = uuid
    }
    log.debug(`${provider} user authenticated successfully:`, user.username)
    return done(null, user)
  }

  const userUuid = uuidv4()
  const now = new Date()
  const uniqueUsername = await ensureUniqueUsername(username)
  const createdUser = await User.create({
    username: uniqueUsername,
    email,
    uuid: userUuid,
    created: now,
    roles: ['user'],
    status: 'active',
    sessions: [session],
    oauth: {
      [provider]: {
        id: String(profile.id),
        username,
        email,
        avatar,
      },
    },
  })
  if (req?.session) {
    req.session.uuid = uuid
  }
  log.debug(`Created new ${provider} user:`, createdUser.username)
  return done(null, createdUser)
}

// passport only keeps the PKCE verifier when a store creates the state. the
// callback route has already checked the state when verify runs
const oauthStateStore = /** @type {any} */ ({
  /** @param {any} req @param {string} verifier @param {Parameters<typeof createOAuthState>[1]} input @param {object} meta @param {(error: any, state?: string) => void} done */
  store(req, verifier, input, meta, done) {
    createOAuthState(req, input, verifier)
      .then((state) => done(null, state))
      .catch(done)
  },
  /** @param {any} req @param {string} state @param {object} meta @param {(error: any, verifier?: string) => void} done */
  verify(req, state, meta, done) {
    done(null, req.oauthState?.codeVerifier)
  },
})

if (config.GITHUB_CLIENT_ID && config.GITHUB_CLIENT_SECRET) {
  const callbackURL = `https://${HOST}${BASE_PATH}/api/auth/provider/callback/github`
  passport.use(
    new GitHubStrategy(
      {
        clientID: config.GITHUB_CLIENT_ID,
        clientSecret: config.GITHUB_CLIENT_SECRET,
        callbackURL: callbackURL,
        pkce: true,
        store: oauthStateStore,
        passReqToCallback: true,
      },
      /**
       * @param {any} req
       * @param {string} accessToken
       * @param {string} refreshToken
       * @param {any} profile
       * @param {(error: any, user?: any, info?: any) => void} done
       */
      async (req, accessToken, refreshToken, profile, done) => {
        try {
          return await applyOAuthLogin(
            req,
            profile,
            'github',
            done,
            'oauth.github.id'
          )
        } catch (error) {
          log.error('Error in GitHub strategy:', error)
          return done(error)
        }
      }
    )
  )
} else {
  if (!config.GITHUB_CLIENT_ID || !config.GITHUB_CLIENT_SECRET) {
    log.warn(
      'GitHub OAuth disabled: Missing GITHUB_CLIENT_ID or GITHUB_CLIENT_SECRET'
    )
  }
}

if (config.DISCORD_CLIENT_ID && config.DISCORD_CLIENT_SECRET) {
  const callbackURL = `https://${HOST}${BASE_PATH}/api/auth/provider/callback/discord`
  passport.use(
    /** @type {any} */
    (
      new DiscordStrategy(
        {
          clientId: config.DISCORD_CLIENT_ID,
          clientSecret: config.DISCORD_CLIENT_SECRET,
          callbackUrl: callbackURL,
          scope: ['identify', 'email'],
          pkce: true,
          store: oauthStateStore,
          passReqToCallback: true,
        },
        // @ts-ignore
        async (req, accessToken, refreshToken, profile, done) => {
          try {
            return await applyOAuthLogin(
              req,
              profile,
              'discord',
              done,
              'oauth.discord.id'
            )
          } catch (error) {
            log.error('Error in Discord strategy:', error)
            return done(error)
          }
        }
      )
    )
  )
} else {
  if (!config.DISCORD_CLIENT_ID || !config.DISCORD_CLIENT_SECRET) {
    log.warn(
      'Discord OAuth disabled: Missing DISCORD_CLIENT_ID or DISCORD_CLIENT_SECRET'
    )
  }
}
module.exports = passport
