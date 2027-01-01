const dotenv = require('dotenv')
const bytes = require('bytes')
const ms = require('ms')
const path = require('path')
const fs = require('fs')
const net = require('net')
const ipaddr = require('ipaddr.js')
const { z } = require('zod')

dotenv.config({ quiet: true })

/**
 * Text that has to be converted, a converter returns undefined for bad input.
 *
 * @template T
 * @param {(value: string) => T | undefined} convert
 * @param {string} error
 */
function converted(convert, error) {
  return z.string().transform((value, context) => {
    const result = convert(value)
    if (result !== undefined) return result
    context.addIssue(error)
    return z.NEVER
  })
}

/** @param {string} value @returns {unknown} */
function parseJson(value) {
  try {
    return JSON.parse(value)
  } catch {
    return undefined
  }
}

/** @param {string} value */
function parseInteger(value) {
  const number = Number(value)
  return Number.isInteger(number) ? number : undefined
}

/** @param {string} value */
function parseDuration(value) {
  const duration = ms(/** @type {import('ms').StringValue} */ (value))
  return Number.isFinite(duration) ? duration : undefined
}

/** @param {string} value */
function parseBytes(value) {
  const match = value
    .trim()
    .match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*(?:([kmgtp]?)b?)$/i)
  return match ? (bytes(`${match[1]}${match[2]}B`) ?? undefined) : undefined
}

// names Express accepts for groups of addresses
const IP_RANGE_NAMES = ['loopback', 'linklocal', 'uniquelocal']

/** @param {string} value */
function parseIp(value) {
  const address = value.trim()
  // ipaddr would also read "1" as an address
  return net.isIP(address) ? address : undefined
}

/** @param {string} value comma separated addresses, subnets or range names */
function parseIpList(value) {
  const entries = value
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean)
  const valid = entries.every((entry) => {
    if (IP_RANGE_NAMES.includes(entry)) return true
    const [address] = entry.split('/', 1)
    if (!parseIp(address)) return false
    return entry === address || ipaddr.isValidCIDR(entry)
  })
  return valid ? entries : undefined
}

/** @param {string} value */
function parseFolder(value) {
  const folder = path.resolve(value)
  try {
    return fs.statSync(folder).isDirectory() ? folder : undefined
  } catch {
    return undefined
  }
}

/** @param {string | undefined} value */
function isWebUrl(value) {
  return /^https?:$/.test(URL.parse(value ?? '')?.protocol ?? '')
}

const JSON_ARRAY = 'must be a JSON array of strings'
const DURATION = 'must be a duration like 30s, 5m, or 1h'
const IP_LIST = 'must be addresses, subnets, loopback, linklocal or uniquelocal'

const text = z.string()
const trimmed = z.string().trim()
const sessionSecret = text.min(32, 'must be at least 32 characters')
const boolean = trimmed.pipe(z.stringbool({ error: 'must be true or false' }))
const integer = converted(parseInteger, 'must be a whole number')
const byteSize = converted(parseBytes, 'must be a size like 500KB or 100MB')
const duration = converted(parseDuration, DURATION)
// plain numbers are already seconds, durations like "5m" are converted
const seconds = converted((value) => {
  const parsed = parseDuration(value)
  if (parsed === undefined || Number.isFinite(Number(value))) return parsed
  return Math.ceil(parsed / 1000)
}, DURATION)
const stringArray = converted(parseJson, JSON_ARRAY).pipe(
  z.array(z.string(JSON_ARRAY), JSON_ARRAY)
)
const ipList = converted(parseIpList, IP_LIST)
// listen() also takes localhost
const bindAddress = converted(
  (value) => (value.trim() === 'localhost' ? 'localhost' : parseIp(value)),
  'must be an IP address or localhost'
)
const basePath = trimmed
  .regex(/^\//, 'must start with a forward slash (/)')
  .regex(/^(?:\/|.*[^/])$/, 'must not end with a forward slash (/)')
  .regex(
    /^(?!.*(?:\/\/|\.\.|[\s\\]))/,
    'must not contain "//", "..", spaces, or backslashes'
  )
  .transform((value) => (value === '/' ? '' : value))

const settings = z.object({
  NODE_ENV: trimmed
    .toLowerCase()
    .pipe(
      z.enum(
        ['development', 'production', 'testing'],
        'must be development, production, or testing'
      )
    ),
  PORT: integer.default(3030),
  NAME: text.default('gdl-api'),
  HOST: trimmed.optional(),
  BIND: bindAddress.default('0.0.0.0'),
  TRUST_PROXY: ipList.default([]),
  BASE_PATH: basePath.prefault('/'),
  BASE_DIR: converted(
    parseFolder,
    'must be an existing folder the server can open'
  ),
  DISALLOWED_DIRS: stringArray.default([
    'config/',
    'functions/',
    'logs/',
    'node_modules',
  ]),
  DISALLOWED_FILES: stringArray.default([
    '.env',
    '.DS_STORE',
    'Thumbs.db',
    'desktop.ini',
  ]),
  DISALLOWED_EXTENSIONS: stringArray.default(['part', 'tmp', 'temp', 'log']),
  MONGODB_URL: text,
  MONGODB_TIMEOUT: duration
    .prefault('5s')
    .pipe(z.number().min(1000, 'must be at least 1s')),
  REDIS_URL: trimmed.optional(),
  REDIS_CACHE_TTL_SECONDS: seconds.default(300),
  REDIS_CACHE_PATCH_FLAG: trimmed.default('gdl.redis.cache.layer.patched'),
  SESSION_SECRET: sessionSecret,
  CORS_ALLOWED_ORIGINS: stringArray.default([]),
  COOKIE_MAX_AGE: duration.prefault('30d'),
  MAX_DEPTH: integer.default(50),
  STAT_DIRECTORY_SIZE: boolean.default(false),
  STAT_FILE_SIZE: boolean.default(false),
  PAGINATION_LIMIT: integer.default(1000),
  RATE_LIMIT_WINDOW: duration.prefault('1m'),
  RATE_LIMIT_MAX: integer.default(100),
  RATE_LIMIT_FILES_MAX: integer.default(2000),
  RATE_LIMIT_AUTH_MAX: integer.default(10),
  LOGIN_FAILURE_WINDOW: duration.prefault('15m'),
  LOGIN_FAILURE_MAX: integer.default(10),
  UPSERT_ON_ACCESS: boolean.default(false),
  CLEANUP_MAX_PERCENT: integer.default(10),
  OAUTH_PROVIDERS: stringArray.default([]),
  FILE_UPLOAD_LIMIT: byteSize.default(100 * 1024 * 1024),
  HASH_ALGORITHM: text.optional(),
  IMAGE_CONCURRENCY: integer.default(2),
  MAX_PIXELS: integer.default(10000),
  MAX_SCALE: integer.default(1000),
  MAX_BUFFER_SIZE: byteSize.optional(),
  MAX_SEARCH_RESULTS: integer.default(1000),
  SIDECAR_FILE: boolean.default(false),
  SIDECAR_FILE_EXTENSION: trimmed
    .toLowerCase()
    .transform((value) => (value.startsWith('.') ? value : `.${value}`))
    .default('.json'),
  LOG_LEVEL: text
    .transform((value) => (/^\s*\d+\s*$/.test(value) ? Number(value) : value))
    .optional(),
  TRANSCODE_VIDEO: boolean.default(false),
  TRANSCODE_AUDIO: boolean.default(false),
  USE_SYSTEM_FFMPEG: boolean.default(false),
  FFMPEG_PATH: text.optional(),
  DISCORD_CLIENT_ID: trimmed.optional(),
  DISCORD_CLIENT_SECRET: trimmed.optional(),
  GITHUB_CLIENT_ID: trimmed.optional(),
  GITHUB_CLIENT_SECRET: trimmed.optional(),
  TURNSTILE_ENABLED: boolean.default(false),
  TURNSTILE_SITE_KEY: trimmed.optional(),
  TURNSTILE_SECRET_KEY: trimmed.optional(),
  UMAMI_ENABLED: boolean.default(false),
  UMAMI_SCRIPT_URL: trimmed.optional(),
  UMAMI_WEBSITE_ID: trimmed.optional(),
})

/** @param {string} name @param {string} error */
const missing = (name, error) => ({
  path: [name],
  error,
  // report it together with the other problems
  when: () => true,
})

const TURNSTILE_KEY = 'is required when TURNSTILE_ENABLED is true'

const schema = settings
  .refine(
    ({ NODE_ENV, HOST }) => NODE_ENV !== 'production' || HOST,
    missing('HOST', 'is required in production')
  )
  .refine(
    ({ TURNSTILE_ENABLED, TURNSTILE_SITE_KEY }) =>
      !TURNSTILE_ENABLED || TURNSTILE_SITE_KEY,
    missing('TURNSTILE_SITE_KEY', TURNSTILE_KEY)
  )
  .refine(
    ({ TURNSTILE_ENABLED, TURNSTILE_SECRET_KEY }) =>
      !TURNSTILE_ENABLED || TURNSTILE_SECRET_KEY,
    missing('TURNSTILE_SECRET_KEY', TURNSTILE_KEY)
  )
  .refine(
    ({ UMAMI_ENABLED, UMAMI_SCRIPT_URL }) =>
      !UMAMI_ENABLED || isWebUrl(UMAMI_SCRIPT_URL),
    missing(
      'UMAMI_SCRIPT_URL',
      'must be a full http(s) url when UMAMI_ENABLED is true'
    )
  )
  .refine(
    ({ UMAMI_ENABLED, UMAMI_WEBSITE_ID }) => !UMAMI_ENABLED || UMAMI_WEBSITE_ID,
    missing('UMAMI_WEBSITE_ID', 'is required when UMAMI_ENABLED is true')
  )

function loadConfig() {
  // a blank value counts as missing
  const values = Object.fromEntries(
    Object.keys(schema.shape)
      .filter((name) => process.env[name]?.trim())
      .map((name) => [name, process.env[name]])
  )
  const result = schema.safeParse(values)
  if (result.success) return result.data
  const problems = result.error.issues.map((issue) => {
    const name = String(issue.path[0])
    if (!(name in values)) {
      return `${name} ${issue.code === 'custom' ? issue.message : 'is required'}`
    }
    // a rejected secret must not end up in the logs
    if (name === 'SESSION_SECRET') return `${name} ${issue.message}`
    return `${name} ${issue.message}, got "${values[name]}"`
  })
  throw new Error(
    `Invalid settings:\n${[...new Set(problems)].map((problem) => `- ${problem}`).join('\n')}`
  )
}

function initConfig() {
  const config = loadConfig()
  console.info('Config loaded successfully')
  return config
}

module.exports = initConfig()
