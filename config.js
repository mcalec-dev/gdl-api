const ms = require('ms')
const bytes = require('bytes')
const dotenv = require('dotenv')
const path = require('path')
const fs = require('fs')

dotenv.config({ quiet: true })

/** @typedef {'array' | 'number' | 'boolean' | 'string' | 'object'} ExpectedType */

/**
 * @typedef {{
 *   env: string,
 *   parse: (value: string | undefined) => unknown,
 *   type: ExpectedType | ExpectedType[]
 * }} SchemaEntry
 */

/**
 * @param {unknown} value
 * @returns {boolean}
 */
function parseBooleanEnv(value) {
  if (value === undefined || value === null) return false
  const v = String(value).trim().toLowerCase()
  switch (v) {
    case '1':
    case 'true':
    case 'yes':
    case 'y':
    case 'on':
      return true
    case '0':
    case 'false':
    case 'no':
    case 'n':
    case 'off':
      return false
  }
  throw new Error(`Invalid boolean value: ${value}`)
}

/**
 * @param {unknown} value
 * @param {string} envName
 * @returns {number}
 */
function parseIntegerEnv(value, envName) {
  const parsed = parseInt(String(value), 10)
  if (!Number.isFinite(parsed)) {
    throw new Error(`${envName} must be a valid integer`)
  }
  return parsed
}

/**
 * @param {unknown} value
 * @param {string} envName
 * @returns {number | undefined}
 */
function parseBytesEnv(value, envName) {
  if (typeof value !== 'string') return undefined
  const normalized = value
    .trim()
    .replace(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*([kmgtp])$/i, '$1$2B')
  const parsed = bytes(normalized)
  if (typeof parsed !== 'number' || !Number.isFinite(parsed)) {
    throw new Error(`${envName} must be a valid byte size`)
  }
  return parsed
}

/**
 * @param {unknown} value
 * @param {string} envName
 * @returns {unknown[]}
 */
function parseJsonArrayEnv(value, envName) {
  if (typeof value !== 'string') {
    throw new Error(`${envName} must be a valid JSON array`)
  }
  let parsed
  try {
    parsed = JSON.parse(value)
  } catch {
    throw new Error(`${envName} must be a valid JSON array`)
  }
  if (!Array.isArray(parsed)) {
    throw new Error(`${envName} must be a JSON array`)
  }
  return parsed
}

/**
 * @param {unknown} value
 * @param {string} envName
 * @returns {number}
 */
function parseMsEnv(value, envName) {
  if (typeof value !== 'string') {
    throw new Error(`${envName} must be a valid duration string`)
  }
  const parsed = ms(/** @type {import('ms').StringValue} */ (value))
  if (!Number.isFinite(parsed)) {
    throw new Error(`${envName} must be a valid duration string`)
  }
  return parsed
}

/**
 * Plain numbers are already seconds, durations like "5m" are converted.
 *
 * @param {unknown} value
 * @param {string} envName
 * @returns {number}
 */
function parseSecondsEnv(value, envName) {
  const parsed = parseMsEnv(value, envName)
  return Number.isFinite(Number(value)) ? parsed : Math.ceil(parsed / 1000)
}

/**
 * @param {unknown} value
 * @returns {string | undefined}
 */
function parseOptionalTrimmedString(value) {
  if (typeof value !== 'string') return undefined
  const trimmed = value.trim()
  return trimmed ? trimmed : undefined
}

/**
 * @param {string} key
 * @param {unknown} value
 * @param {ExpectedType | ExpectedType[]} expectedTypes
 */
function validateParsedEnvType(key, value, expectedTypes) {
  if (value === undefined || value === null) return
  const types = Array.isArray(expectedTypes) ? expectedTypes : [expectedTypes]
  const isValid = types.some((expectedType) => {
    switch (expectedType) {
      case 'array':
        return Array.isArray(value)
      case 'number':
        return Number.isFinite(value)
      case 'boolean':
        return typeof value === 'boolean'
      case 'string':
        return typeof value === 'string'
      case 'object':
        return value && typeof value === 'object' && !Array.isArray(value)
      default:
        return false
    }
  })
  if (!isValid) {
    throw new Error(
      `${key} has invalid type after parsing. Expected ${types.join(' or ')}`
    )
  }
}

/**
 * @param {unknown} value
 * @returns {string}
 */
function parseNodeEnv(value) {
  if (typeof value !== 'string') {
    throw new Error('NODE_ENV must be a string')
  }
  const trimmed = value.trim().toLowerCase()
  const vals = ['development', 'production', 'testing']
  if (!vals.includes(trimmed)) {
    throw new Error(`NODE_ENV must be one of: ${vals.join(', ')}`)
  }
  return trimmed
}

/**
 * @param {unknown} value
 * @returns {'false' | 'file' | 'dir' | 'all'}
 */
function parseUpsertOnAccess(value) {
  if (value === undefined || value === null || String(value).trim() === '') {
    return 'false'
  }
  const normalized = String(value).trim().toLowerCase()
  if (normalized === 'true') return 'all'
  if (['false', 'file', 'dir', 'all'].includes(normalized)) {
    return /** @type {'false' | 'file' | 'dir' | 'all'} */ (normalized)
  }
  throw new Error('UPSERT_ON_ACCESS must be one of: false, file, dir, all')
}

/**
 * @param {unknown} baseDirPath
 * @returns {string}
 */
function validatePath(baseDirPath) {
  if (!baseDirPath || typeof baseDirPath !== 'string') {
    throw new Error('BASE_DIR environment variable must be set and be a string')
  }
  try {
    const resolvedPath = path.resolve(baseDirPath)
    if (!fs.existsSync(resolvedPath)) {
      throw new Error(`BASE_DIR does not exist: ${resolvedPath}`)
    }
    const stats = fs.statSync(resolvedPath)
    if (!stats.isDirectory()) {
      throw new Error(`BASE_DIR is not a directory: ${resolvedPath}`)
    }
    return resolvedPath
  } catch (error) {
    if (error instanceof Error && error.message.includes('BASE_DIR')) {
      throw error
    }
    const message = error instanceof Error ? error.message : String(error)
    throw new Error(`Invalid BASE_DIR configuration: ${message}`)
  }
}

/**
 * @param {unknown} basePath
 * @returns {string}
 */
function validateBasePath(basePath) {
  if (typeof basePath !== 'string') {
    throw new Error('BASE_PATH must be a string')
  }
  const trimmed = basePath.trim()
  if (!trimmed.startsWith('/')) {
    throw new Error('BASE_PATH must start with a forward slash (/)')
  }
  if (trimmed.length > 1 && trimmed.endsWith('/')) {
    throw new Error(
      'BASE_PATH must not end with a forward slash (/) unless it is just "/"'
    )
  }
  if (trimmed.includes('//')) {
    throw new Error(
      'BASE_PATH must not contain consecutive forward slashes (//)'
    )
  }
  if (trimmed.includes(' ')) {
    throw new Error('BASE_PATH must not contain spaces')
  }
  if (trimmed.includes('\\')) {
    throw new Error('BASE_PATH must not contain backslashes (\\)')
  }
  if (trimmed.includes('..')) {
    throw new Error(
      'BASE_PATH must not contain ".." to prevent directory traversal'
    )
  }
  if (trimmed === '/') return ''
  return trimmed ? trimmed : ''
}

/** @type {Record<string, SchemaEntry>} */
const schema = {
  NODE_ENV: { env: 'NODE_ENV', parse: (v) => parseNodeEnv(v), type: 'string' },
  PORT: {
    env: 'PORT',
    parse: (v) => parseIntegerEnv(v, 'PORT'),
    type: 'number',
  },
  NAME: { env: 'NAME', parse: (v) => v, type: 'string' },
  HOST: { env: 'HOST', parse: parseOptionalTrimmedString, type: 'string' },
  BIND: { env: 'BIND', parse: (v) => v, type: 'string' },
  BASE_PATH: { env: 'BASE_PATH', parse: validateBasePath, type: 'string' },
  BASE_DIR: { env: 'BASE_DIR', parse: validatePath, type: 'string' },
  DISALLOWED_DIRS: {
    env: 'DISALLOWED_DIRS',
    parse: (v) => parseJsonArrayEnv(v, 'DISALLOWED_DIRS'),
    type: 'array',
  },
  DISALLOWED_FILES: {
    env: 'DISALLOWED_FILES',
    parse: (v) => parseJsonArrayEnv(v, 'DISALLOWED_FILES'),
    type: 'array',
  },
  DISALLOWED_EXTENSIONS: {
    env: 'DISALLOWED_EXTENSIONS',
    parse: (v) => parseJsonArrayEnv(v, 'DISALLOWED_EXTENSIONS'),
    type: 'array',
  },
  MONGODB_URL: { env: 'MONGODB_URL', parse: (v) => v, type: 'string' },
  REDIS_URL: {
    env: 'REDIS_URL',
    parse: parseOptionalTrimmedString,
    type: 'string',
  },
  REDIS_CACHE_TTL_SECONDS: {
    env: 'REDIS_CACHE_TTL_SECONDS',
    parse: (v) => parseSecondsEnv(v, 'REDIS_CACHE_TTL_SECONDS'),
    type: 'number',
  },
  REDIS_CACHE_PATCH_FLAG: {
    env: 'REDIS_CACHE_PATCH_FLAG',
    parse: (v) =>
      typeof v === 'string' && v.trim()
        ? v.trim()
        : 'gdl.redis.cache.layer.patched',
    type: 'string',
  },
  SESSION_SECRET: { env: 'SESSION_SECRET', parse: (v) => v, type: 'string' },
  CORS_ALLOWED_ORIGINS: {
    env: 'CORS_ALLOWED_ORIGINS',
    parse: (v) =>
      typeof v === 'string' && v.trim()
        ? parseJsonArrayEnv(v, 'CORS_ALLOWED_ORIGINS')
        : [],
    type: 'array',
  },
  COOKIE_MAX_AGE: {
    env: 'COOKIE_MAX_AGE',
    parse: (v) => parseMsEnv(v, 'COOKIE_MAX_AGE'),
    type: 'number',
  },
  MAX_DEPTH: {
    env: 'MAX_DEPTH',
    parse: (v) => parseIntegerEnv(v, 'MAX_DEPTH'),
    type: 'number',
  },
  STAT_DIRECTORY_SIZE: {
    env: 'STAT_DIRECTORY_SIZE',
    parse: parseBooleanEnv,
    type: 'boolean',
  },
  STAT_FILE_SIZE: {
    env: 'STAT_FILE_SIZE',
    parse: parseBooleanEnv,
    type: 'boolean',
  },
  PAGINATION_LIMIT: {
    env: 'PAGINATION_LIMIT',
    parse: (v) => parseIntegerEnv(v, 'PAGINATION_LIMIT'),
    type: 'number',
  },
  RATE_LIMIT_WINDOW: {
    env: 'RATE_LIMIT_WINDOW',
    parse: (v) => parseMsEnv(v, 'RATE_LIMIT_WINDOW'),
    type: 'number',
  },
  RATE_LIMIT_MAX: {
    env: 'RATE_LIMIT_MAX',
    parse: (v) => parseIntegerEnv(v, 'RATE_LIMIT_MAX'),
    type: 'number',
  },
  UPSERT_ON_ACCESS: {
    env: 'UPSERT_ON_ACCESS',
    parse: parseUpsertOnAccess,
    type: 'string',
  },
  OAUTH_PROVIDERS: {
    env: 'OAUTH_PROVIDERS',
    parse: (v) => parseJsonArrayEnv(v, 'OAUTH_PROVIDERS'),
    type: 'array',
  },
  FILE_UPLOAD_LIMIT: {
    env: 'FILE_UPLOAD_LIMIT',
    parse: (v) => parseBytesEnv(v, 'FILE_UPLOAD_LIMIT'),
    type: 'number',
  },
  HASH_ALGORITHM: { env: 'HASH_ALGORITHM', parse: (v) => v, type: 'string' },
  MAX_PIXELS: {
    env: 'MAX_PIXELS',
    parse: (v) => parseIntegerEnv(v, 'MAX_PIXELS'),
    type: 'number',
  },
  MAX_SCALE: {
    env: 'MAX_SCALE',
    parse: (v) => parseIntegerEnv(v, 'MAX_SCALE'),
    type: 'number',
  },
  MAX_BUFFER_SIZE: {
    env: 'MAX_BUFFER_SIZE',
    parse: (v) => parseBytesEnv(v, 'MAX_BUFFER_SIZE'),
    type: 'number',
  },
  MAX_SEARCH_RESULTS: {
    env: 'MAX_SEARCH_RESULTS',
    parse: (v) => parseIntegerEnv(v, 'MAX_SEARCH_RESULTS'),
    type: 'number',
  },
  SIDECAR_FILE: {
    env: 'SIDECAR_FILE',
    parse: parseBooleanEnv,
    type: 'boolean',
  },
  SIDECAR_FILE_EXTENSION: {
    env: 'SIDECAR_FILE_EXTENSION',
    parse: (v) => {
      const extension =
        typeof v === 'string' && v.trim() ? v.trim().toLowerCase() : '.json'
      return extension.startsWith('.') ? extension : `.${extension}`
    },
    type: 'string',
  },
  LOG_LEVEL: {
    env: 'LOG_LEVEL',
    parse: (v) => {
      const intValue = parseInt(String(v), 10)
      return Number.isFinite(intValue) && String(intValue) === String(v).trim()
        ? intValue
        : v
    },
    type: ['string', 'number'],
  },
  TRANSCODE_VIDEO: {
    env: 'TRANSCODE_VIDEO',
    parse: parseBooleanEnv,
    type: 'boolean',
  },
  TRANSCODE_AUDIO: {
    env: 'TRANSCODE_AUDIO',
    parse: parseBooleanEnv,
    type: 'boolean',
  },
  USE_SYSTEM_FFMPEG: {
    env: 'USE_SYSTEM_FFMPEG',
    parse: parseBooleanEnv,
    type: 'boolean',
  },
  FFMPEG_PATH: {
    env: 'FFMPEG_PATH',
    parse: (v) => v,
    type: 'string',
  },
  DISCORD_CLIENT_ID: {
    env: 'DISCORD_CLIENT_ID',
    parse: parseOptionalTrimmedString,
    type: 'string',
  },
  DISCORD_CLIENT_SECRET: {
    env: 'DISCORD_CLIENT_SECRET',
    parse: parseOptionalTrimmedString,
    type: 'string',
  },
  GITHUB_CLIENT_ID: {
    env: 'GITHUB_CLIENT_ID',
    parse: parseOptionalTrimmedString,
    type: 'string',
  },
  GITHUB_CLIENT_SECRET: {
    env: 'GITHUB_CLIENT_SECRET',
    parse: parseOptionalTrimmedString,
    type: 'string',
  },
}
/** @type {Record<string, unknown>} */
const config = {}
for (const [key, entry] of Object.entries(schema)) {
  const { env, parse, type } = entry
  const value = env ? process.env[env] : undefined
  const parsed = parse(value)
  validateParsedEnvType(key, parsed, type)
  config[key] = parsed
}
console.info('Config loaded successfully')
module.exports = config
