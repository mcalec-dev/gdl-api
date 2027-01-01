const express = require('express')
const session = require('express-session')
const {
  NODE_ENV,
  PORT,
  NAME,
  HOST,
  BIND,
  TRUST_PROXY,
  BASE_PATH,
  BASE_DIR,
  SESSION_SECRET,
  MONGODB_URL,
  COOKIE_MAX_AGE,
  RATE_LIMIT_MAX,
  RATE_LIMIT_FILES_MAX,
  RATE_LIMIT_AUTH_MAX,
  TURNSTILE_ENABLED,
  TURNSTILE_SITE_KEY,
  UMAMI_ENABLED,
  UMAMI_SCRIPT_URL,
  UMAMI_WEBSITE_ID,
} = /** @type {any} */ (require('./config'))
const { initDbCacheLayer } = require('./utils/db/mongooseCacheLayer.js')
const app = express()
const packageMetadata = require('./package.json')
const {
  initSessionStore,
  shutdownSessionStore,
} = require('./utils/sessionStore')
const {
  enforceActiveSession,
  PASSWORD_MIN_LENGTH,
} = require('./utils/authUtils')
const { mongoOptions } = require('./utils/db/mongoOptions')
const { addMissingSearchText } = require('./utils/search/searchText')
const { allowedCorsOrigins, buildUrl } = require('./utils/urlUtils')
const { buildSitemap, buildRobots, siteOrigin } = require('./utils/sitemap')
const { cacheControl } = require('./utils/cacheControl')
const { pagePolicy } = require('./utils/pagePolicy')
const { csrfProtection } = require('./utils/csrf')
const { ignoreWeakIfRange } = require('./utils/preconditions')
const passport = require('./utils/passport')
const path = require('path')
const chalk = require('chalk')
const server = require('http').createServer(app)
const swaggerUi = require('swagger-ui-express')
const helmet = require('helmet').default
const morganBody =
  /** @type {(app: import('express').Application, options?: object) => void} */ (
    /** @type {unknown} */ (require('morgan-body'))
  )
const { createRateLimit } = require('./utils/rateLimit')
const lusca = require('lusca')
const cors = require('cors')
const favicon = require('serve-favicon')
const log = require('./utils/logHandler')
const sendResponse = require('./utils/resUtils')
const { startCron, stopCron } = require('./utils/cron')
const { getTranscodeSupport } = require('./utils/ffmpeg/ffmpeg')
const {
  getViteAssets,
  getViteConfig,
  getViteStylesheet,
} = require('./utils/vite')
const { MulterError } = require('multer')

const HSTS_MAX_AGE_SECONDS = 365 * 24 * 60 * 60

const htmlCache = cacheControl('privateRevalidate')
const pageCsp = pagePolicy()
const transcode = getTranscodeSupport()

const VITE_ENTRIES = [
  'admin',
  'announcements',
  'contextmenu',
  'dashboard',
  'files',
  'login',
  'navbar',
  'pools',
  'random',
  'register',
  'search',
  'settings',
  'stats',
  'modal',
]

async function initSwagger() {
  try {
    const yaml = require('js-yaml')
    const fs = require('fs').promises
    const swaggerPath = path.join(__dirname, 'openapi.yaml')
    const swaggerFile = await fs.readFile(swaggerPath, 'utf8')
    const swaggerSpec = /** @type {import('swagger-ui-express').JsonObject} */ (
      yaml.load(swaggerFile)
    )
    const host = String(await HOST)
    const basePathSegments = String(BASE_PATH || '')
      .split('/')
      .filter(Boolean)
    const basePath = basePathSegments.length
      ? `/${basePathSegments.join('/')}`
      : ''
    swaggerSpec.servers = [
      {
        url: buildUrl(siteOrigin(host, NODE_ENV), `${basePath}/api`),
        description: NODE_ENV,
      },
    ]
    swaggerSpec.info.version = packageMetadata.version
    // the validator needs {name}* for nested paths, but swagger ui shows the *
    swaggerSpec.paths = Object.fromEntries(
      Object.entries(swaggerSpec.paths).map(([route, operations]) => [
        route.replace(/\}\*/g, '}'),
        operations,
      ])
    )
    app.use(
      `${BASE_PATH}/docs`,
      htmlCache,
      pageCsp,
      swaggerUi.serve,
      swaggerUi.setup(swaggerSpec, {
        customCssUrl: `${basePath}/css/swagger.css`,
        customJs: `${basePath}/js/swagger.js`,
        // deep links put a link inside the button of every operation
        swaggerOptions: { deepLinking: false },
      })
    )
  } catch (error) {
    log.error('Error loading Swagger spec:', error)
    throw error
  }
}

async function initDB() {
  initDbCacheLayer()
  await initSessionStore()
  const uri = MONGODB_URL.toString()
  let mongodb = null
  mongodb = await require('mongoose').connect(uri, { ...mongoOptions })
  if (mongodb != null) log.info('MongoDB connected')
  if (mongodb === null) throw new Error('MongoDB connection failed')
  // before listening, so no search runs against records that lack it
  await addMissingSearchText()
  const gridfsUtils = require('./utils/gridfsUtils')
  gridfsUtils.initGridFS()
}

async function webVars() {
  const vite = getViteConfig()
  const viteAssets = {}
  let viteStylesheet = ''
  if (!vite.enabled) {
    const assets = await Promise.all(
      VITE_ENTRIES.map(async (entry) => [entry, await getViteAssets(entry)])
    )
    Object.assign(viteAssets, Object.fromEntries(assets))
    viteStylesheet = await getViteStylesheet()
  }
  return {
    title: NAME,
    description: packageMetadata.description || 'description',
    author: packageMetadata.author || 'author',
    keywords: Array.isArray(packageMetadata.keywords)
      ? packageMetadata.keywords.join(', ')
      : packageMetadata.keywords || 'keywords',
    url: await HOST,
    image: '/svg/nodejs.svg',
    basePath: BASE_PATH,
    vite,
    viteAssets,
    viteStylesheet,
    turnstileSiteKey: TURNSTILE_ENABLED ? TURNSTILE_SITE_KEY : '',
    passwordMinLength: PASSWORD_MIN_LENGTH,
    transcode,
    umami: UMAMI_ENABLED
      ? { scriptUrl: UMAMI_SCRIPT_URL, websiteId: UMAMI_WEBSITE_ID }
      : null,
  }
}

async function renderApp() {
  const pages = [
    'random',
    'stats',
    'search',
    'files',
    'login',
    'register',
    'dashboard',
    'admin',
  ]
  for (const page of pages) {
    if (!page) continue
    app.get(`${BASE_PATH}/${page}/`, htmlCache, pageCsp, async (req, res) => {
      try {
        var vars = await webVars()
        await res.render(page, {
          ...vars,
          title: page.charAt(0).toUpperCase() + page.slice(1),
          currentPage: page,
        })
      } catch (error) {
        log.error(`Error rendering ${page} page:`, error)
        sendResponse.error(res, 500, 'Error rendering page!')
      }
    })
  }
  app.get(
    [`${BASE_PATH}/`, `${BASE_PATH}/home/`],
    htmlCache,
    pageCsp,
    async (req, res) => {
      try {
        var vars = await webVars()
        await res.render('index', {
          ...vars,
          title: 'Home',
          currentPage: 'home',
        })
      } catch (error) {
        log.error('Error rendering home page:', error)
        sendResponse.error(res, 500, 'Error rendering page!')
      }
    }
  )
  app.get(
    `${BASE_PATH}/files/*subdir`,
    htmlCache,
    pageCsp,
    async (req, res) => {
      try {
        const vars = await webVars()
        await res.render('files', {
          ...vars,
          title: 'Files',
          currentPage: 'files',
        })
      } catch (error) {
        log.error('Error rendering files page:', error)
        sendResponse.error(res, 500, 'Error rendering page!')
      }
    }
  )
  app.get(`${BASE_PATH}/404/`, htmlCache, pageCsp, async (req, res) => {
    try {
      var vars = await webVars()
      await res.render('404', {
        ...vars,
        title: 'Not Found',
        currentPage: 'Not Found',
      })
    } catch (error) {
      log.error('Error rendering 404 page:', error)
      sendResponse.error(res, 500, 'Error rendering page!')
    }
  })
}

async function initApp() {
  // false rather than an empty list, so the rate limiter warns about proxy headers
  app.set('trust proxy', TRUST_PROXY.length > 0 ? TRUST_PROXY : false)
  // first, so errors from the body parsers and rate limit get these headers too
  app.use(
    helmet({
      contentSecurityPolicy: false,
      strictTransportSecurity: false,
    })
  )
  const hsts = helmet.strictTransportSecurity({
    maxAge: HSTS_MAX_AGE_SECONDS,
    includeSubDomains: true,
  })
  app.use((req, res, next) => (req.secure ? hsts(req, res, next) : next()))
  app.use(
    lusca({
      xframe: 'SAMEORIGIN',
      nosniff: true,
      referrerPolicy: 'same-origin',
    })
  )
  if (BASE_PATH) {
    app.get('/', (req, res) => {
      res.redirect(302, `${BASE_PATH}/`)
    })
    app.post('/', (req, res) => {
      res.redirect(307, `${BASE_PATH}/`)
    })
  }
  app.use(
    cors({
      origin: allowedCorsOrigins(),
      maxAge: 86400,
    })
  )
  app.use(express.urlencoded({ extended: true }))
  app.use(express.json())
  if (NODE_ENV === 'development' || NODE_ENV === 'testing') {
    morganBody(app, {
      noColors: false,
      prettify: true,
      includeNewLine: true,
      logReqDateTime: true,
      dateTimeFormat: 'utc',
      logReqUserAgent: true,
      logRequestBody: false,
      logResponseBody: false,
      logIP: true,
      theme: 'defaultTheme',
      immediateReqLog: true,
    })
  }
  app.use(ignoreWeakIfRange)
  // these are the same for everyone, so they are sent before the session cookie
  app.use(
    `${BASE_PATH}`,
    express.static('public', {
      etag: true,
      lastModified: true,
      maxAge: '1y',
      redirect: true,
      dotfiles: 'ignore',
      setHeaders: (res) => {
        res.setHeader('Cache-Control', 'no-cache')
      },
    })
  )
  app.use(favicon(path.join(__dirname, 'public', 'favicon.ico')))
  // below the static files, a page loads dozens of them
  const filesLimit = createRateLimit({ limit: RATE_LIMIT_FILES_MAX })
  app.use(`${BASE_PATH}/api/files`, (req, res, next) => {
    res.locals.hasFilesLimit = true
    filesLimit(req, res, next)
  })
  app.use(
    createRateLimit({
      limit: RATE_LIMIT_MAX,
      skip: (req, res) => Boolean(res.locals.hasFilesLimit),
    })
  )
  app.use(
    [`${BASE_PATH}/api/auth/login`, `${BASE_PATH}/api/auth/register`],
    createRateLimit({ limit: RATE_LIMIT_AUTH_MAX })
  )
  app.get(
    `${BASE_PATH}/sitemap.xml`,
    cacheControl('publicStatic'),
    async (req, res) => {
      const origin = siteOrigin(String(await HOST), NODE_ENV)
      res.type('application/xml').send(buildSitemap(origin, BASE_PATH))
    }
  )
  app.get(
    [...new Set(['/robots.txt', `${BASE_PATH}/robots.txt`])],
    cacheControl('publicStatic'),
    async (req, res) => {
      const origin = siteOrigin(String(await HOST), NODE_ENV)
      res.type('text/plain').send(buildRobots(origin, BASE_PATH))
    }
  )
  app.use(csrfProtection())
  app.use(
    session({
      secret: SESSION_SECRET,
      resave: false,
      saveUninitialized: false,
      rolling: true,
      /** @type any */
      store: await initSessionStore(),
      cookie: {
        secure: NODE_ENV === 'production',
        maxAge: COOKIE_MAX_AGE,
        path: '/',
        httpOnly: true,
        sameSite: 'lax',
      },
    })
  )
  app.use(passport.initialize())
  app.use(passport.session())
  app.use(enforceActiveSession)
  app.set('view engine', 'ejs')
  app.set('views', path.join(__dirname, 'views'))
}

async function initRoutes() {
  app.use(
    `${BASE_PATH}`,
    require('express-openapi-validator').middleware({
      apiSpec: 'openapi.yaml',
      validateApiSpec: true,
      validateResponses: false,
      validateRequests: true,
      validateSecurity: false,
      // multer handles uploads after the role check, parsing twice breaks them
      ignorePaths: (/** @type {string} */ path) =>
        [path, path.slice(String(BASE_PATH).length)].some((value) =>
          /^\/+api\/upload\/?$/i.test(value)
        ),
      // BASE_PATH is not part of the paths in the spec
      useRequestUrl: true,
      ignoreUndocumented: true,
    })
  )
  try {
    app.use(`${BASE_PATH}`, require('./routes'))
    log.info('API routes mounted')
  } catch (error) {
    log.error('Error mounting API routes:', error)
    throw error
  }
  await renderApp()
  log.info('Frontend routes mounted')
  app.use(htmlCache, pageCsp, async (req, res) => {
    log.debug('Page not found:', req.path)
    try {
      var vars = await webVars()
      res.status(404).render('404', {
        ...vars,
        title: 'Not Found',
        currentPage: 'Not Found',
      })
    } catch (error) {
      log.error('Error rendering 404 page:', error)
      sendResponse.error(res, 500, 'Error rendering page!')
    }
  })
  app.use(
    /** @type {import('express').ErrorRequestHandler} */ (
      (error, req, res, next) => {
        log.error('An error occured:', error.message)
        log.error(error.stack)
        if (res.headersSent) {
          return next(error)
        }
        if (error && error.name === 'UnauthorizedError') {
          return sendResponse.error(
            res,
            401,
            'Invalid or missing authentication token'
          )
        }
        if (error instanceof MulterError) {
          const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
          return sendResponse.error(res, status, error.message)
        }
        if (error?.type === 'encoding.unsupported') {
          // what express.json and express.urlencoded can decompress
          res.set('Accept-Encoding', 'gzip, deflate, br, zstd')
        }
        if (error?.status && error?.message) {
          return sendResponse.error(res, error.status, error.message)
        }
        return sendResponse.error(res, 500, 'Internal Server Error')
      }
    )
  )
}

process.on('uncaughtException', (error) => {
  log.error('Uncaught Exception:', error)
  process.exit(1)
})

process.on('unhandledRejection', (reason, promise) => {
  log.error('Unhandled Rejection at:', promise, 'reason:', reason)
  process.exit(1)
})

let isShuttingDown = false
// docker kills the process 10s after asking it to stop
const SHUTDOWN_GRACE_MS = 5000

async function shutdown() {
  if (isShuttingDown) return
  isShuttingDown = true
  stopCron()
  try {
    if (server.listening) {
      /** @type {Promise<void>} */
      const serverClosed = new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error)
          else resolve()
        })
      })
      // close() waits for every request, and a stalled one never finishes
      const cutOff = setTimeout(() => {
        log.warn('Closing the connections that are still open')
        server.closeAllConnections()
      }, SHUTDOWN_GRACE_MS)
      await serverClosed.finally(() => clearTimeout(cutOff))
    }
    log.info('HTTP server shut down')
  } catch (error) {
    log.error('Failed to shut down HTTP server:', error)
  }
  try {
    await shutdownSessionStore()
    log.info('Session store shut down')
  } catch (error) {
    log.error('Failed to shut down session store:', error)
  }
  try {
    await require('mongoose').connection.close()
    log.info('MongoDB connection shut down')
  } catch (error) {
    log.error('Failed to shut down MongoDB connection:', error)
  }
  log.info('Process terminated')
  // a sync can still be hashing a large file, with nowhere left to save it
  setTimeout(() => process.exit(), 1000).unref()
}

process.on('SIGTERM', () => void shutdown())

async function verifyConfig() {
  try {
    await require('fs').promises.access(BASE_DIR)
    log.debug('Base directory accessible:', BASE_DIR)
  } catch (error) {
    log.error('Base directory inaccessible:', BASE_DIR)
    log.error(error instanceof Error ? error.stack : String(error))
    process.exit(1)
  }
}
const banner = async () => {
  log.info(chalk.dim('━'.repeat(50)))
  log.info(
    '\n' +
      chalk.cyan(
        require('figlet').textSync(NAME, {
          font: 'Standard',
          horizontalLayout: 'full',
          verticalLayout: 'default',
          whitespaceBreak: true,
        })
      )
  )
  log.info(chalk.dim('━'.repeat(50)))
  log.info(chalk.gray('Status:'), chalk.green('Online'))
  log.info(chalk.gray('Mode:'), chalk.green(NODE_ENV))
  log.info(chalk.gray('URL:'), chalk.green((await HOST) + BASE_PATH))
  log.info(chalk.gray('Port:'), chalk.green(PORT))
  log.info(chalk.gray('Directory:'), chalk.green(BASE_DIR))
  log.info(chalk.dim('━'.repeat(50)))
}

async function main() {
  try {
    await verifyConfig()
    await initDB()
    await initApp()
    await initSwagger()
    await initRoutes()
    server.once('error', (error) => {
      log.error('Failed to start server:', error)
      process.exit(1)
    })
    server.listen(PORT, BIND, () => {
      log.info(`Server is listening on port ${PORT}`)
      log.info(`Server is running in ${NODE_ENV} mode`)
      void banner().catch((error) => {
        log.error('Failed to display banner:', error)
      })
      void startCron().catch((error) => {
        log.error('Failed to start cron tasks:', error)
      })
    })
  } catch (error) {
    log.error('Failed to start server:', error)
    process.exit(1)
  }
}

main()

module.exports = app
