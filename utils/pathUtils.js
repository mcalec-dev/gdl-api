const path = require('path')
const log = require('./logHandler')
const normalizePath = require('normalize-path')
const resolvePath = require('resolve-path')
const slash = require('slash').default

/** @param {string} filePath */
const pathExists = async (filePath) => {
  try {
    await require('fs').promises.access(filePath)
    return true
  } catch (/** @type {any} */ error) {
    if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') return false
    throw error
  }
}

/**
 * A drive that isn't mounted leaves an empty folder behind.
 *
 * @param {string} dirPath
 */
const isEmptyFolder = async (dirPath) => {
  const names = await require('fs').promises.readdir(dirPath)
  return names.every((name) => name.startsWith('.'))
}

/**
 * @param {string} s
 * @returns {string}
 */
const normalizeString = (s) => s.trim().normalize('NFC')

/** @param {string} value */
const fwdSlash = (value) => slash(value)

/**
 * @param {string | null | undefined} input
 * @returns {string | null} the unchanged name, or null when it is not allowed
 */
const validatePathComponent = (input) => {
  if (!input) return null
  const name = String(input)
  // on windows a colon opens a file stream, which gets past the exclude rules
  const forbidden = process.platform === 'win32' ? /[\\/\0:]/ : /[\\/\0]/
  if (name === '.' || name === '..' || forbidden.test(name)) {
    log.info('Rejected path component:', input)
    return null
  }
  return name
}

/**
 * @param {string | string[] | null | undefined} rawPath
 * @returns {string[] | null}
 */
const validatePathSegments = (rawPath) => {
  if (!rawPath) return null
  const parts = (
    Array.isArray(rawPath) ? rawPath : String(rawPath).split('/')
  ).filter(Boolean)
  return parts.every(validatePathComponent) ? parts : null
}

/**
 * @param {string} baseDir
 * @param {...(string | null | undefined)} pathComponents
 * @returns {string | null}
 */
const safePath = (baseDir, ...pathComponents) => {
  try {
    const segments = pathComponents
      .filter((c) => c != null && c !== '')
      .flatMap((c) => String(c).split('/'))
      .filter(Boolean)
    if (!segments.every(validatePathComponent)) return null
    if (segments.length === 0) return path.resolve(baseDir)
    return resolvePath(baseDir, segments.join('/'))
  } catch (error) {
    log.info('safePath rejected:', error)
    return null
  }
}

/**
 * The full form of a path that is inside the directory, or null for any other.
 *
 * @param {string} directory
 * @param {string} filePath
 */
const pathInside = (directory, filePath) => {
  const resolved = path.resolve(filePath)
  return resolved.startsWith(path.resolve(directory) + path.sep)
    ? resolved
    : null
}

/**
 * @param {string} targetPath
 * @param {string} baseDir
 * @returns {boolean}
 */
const isPathSafe = (targetPath, baseDir) => {
  if (
    !targetPath ||
    !baseDir ||
    typeof targetPath !== 'string' ||
    typeof baseDir !== 'string'
  ) {
    return false
  }
  try {
    const rel = path.relative(path.resolve(baseDir), path.resolve(targetPath))
    resolvePath(baseDir, rel)
    return true
  } catch {
    return false
  }
}

/**
 * @param {string} pathStr
 * @returns {string}
 */
const normalizeAndEncodePath = (pathStr) => {
  const normalized = normalizePath(pathStr)
  log.debug('Normalized path:', normalized)
  return normalized
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')
}

/**
 * @param {{collection?: string, author?: string, splat?: string | string[]}} params
 * @returns {{
 *   collection: string | null,
 *   author: string | null,
 *   splat: string | null,
 *   isValid: boolean
 * }}
 */
const validateRequestParams = (params) => {
  if (!params || typeof params !== 'object') {
    return { collection: null, author: null, splat: null, isValid: false }
  }
  const collection = validatePathComponent(params.collection)
  const author = validatePathComponent(params.author)
  const splatParts = params.splat ? validatePathSegments(params.splat) : null
  return {
    collection,
    author,
    splat: splatParts ? splatParts.join('/') : null,
    isValid:
      collection !== null &&
      (!params.author || author !== null) &&
      (!params.splat || splatParts !== null),
  }
}

/**
 * @param {string} baseApiPath
 * @param {string} relativePath
 * @returns {string}
 */
const safeApiPath = (baseApiPath, relativePath) => {
  if (!relativePath) return baseApiPath
  const encoded = normalizePath(relativePath)
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/')
  const result = `${baseApiPath}/${encoded}`.replace(/\/+/g, '/')
  return result.endsWith('/') ? result : result + '/'
}

/**
 * @param {string} filename
 * @param {string[]} [allowedExtensions=[]]
 * @returns {boolean}
 */
const hasAllowedFileExtension = (filename, allowedExtensions = []) => {
  if (!filename || typeof filename !== 'string') return false
  if (!allowedExtensions.length) return true
  const ext = path.extname(filename).toLowerCase()
  return allowedExtensions.some(
    (e) => (e.startsWith('.') ? e : `.${e}`).toLowerCase() === ext
  )
}

/**
 * @param {string} localBase
 * @param {string} [relativePath='']
 * @param {string} [baseApiPath='']
 * @returns {{
 *   local: string,
 *   relative: string,
 *   remote: string
 * } | null}
 */
const buildPaths = (localBase, relativePath, baseApiPath = '') => {
  try {
    if (!localBase || typeof localBase !== 'string') {
      log.warn('Invalid localBase in buildPaths')
      return null
    }
    const rel = relativePath ? normalizePath(relativePath) : ''
    if (rel && !validatePathSegments(rel)) {
      log.warn('Invalid path segments in buildPaths:', rel)
      return null
    }
    const local = normalizePath(path.join(localBase, rel))
    let remote = safeApiPath(`${baseApiPath}/api/files`, rel)
    if (remote) {
      remote = remote.replace(/([^:])\/\//g, '$1/')
      if (/\.[a-zA-Z0-9]+\/$/.test(remote))
        remote = remote.replace(/(\.[a-zA-Z0-9]+)\/$/, '$1')
    }
    return { local, relative: rel, remote }
  } catch (error) {
    log.error('Error in buildPaths:', error)
    return null
  }
}

/**
 * @param {string} relativePath
 * @returns {{ collection: string | null, author: string | null }}
 */
const deriveCollectionAuthor = (relativePath) => {
  try {
    if (!relativePath || typeof relativePath !== 'string')
      return { collection: null, author: null }
    const parts = normalizePath(relativePath).split('/').filter(Boolean)
    return { collection: parts[0] || null, author: parts[1] || null }
  } catch (error) {
    log.error('Error in deriveCollectionAuthor:', error)
    return { collection: null, author: null }
  }
}

module.exports = {
  normalizeString,
  toForwardSlash: fwdSlash,
  normalizePath,
  normalizeAndEncodePath,
  validatePathComponent,
  validatePathSegments,
  safePath,
  isPathSafe,
  pathInside,
  validateRequestParams,
  safeApiPath,
  pathExists,
  isEmptyFolder,
  hasAllowedFileExtension,
  buildPaths,
  deriveCollectionAuthor,
}
