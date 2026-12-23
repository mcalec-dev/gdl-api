const log = require('../logHandler')
const { toForwardSlash } = require('../pathUtils')
const {
  redisDeletePattern,
  redisGetManyJson,
  redisSetMany,
} = require('../db/redisClient')
const { REDIS_URL, REDIS_CACHE_TTL_SECONDS } = require('../../config')

/**
 * @param {string} dirPath
 * @param {number} page
 * @param {number} limit
 * @param {string} sortBy
 * @param {string} direction
 * @param {boolean} includeMetadata
 * @param {string} origin
 */
function getPaginationCacheKey(
  dirPath,
  page,
  limit,
  sortBy,
  direction,
  includeMetadata,
  origin
) {
  const normalized = toForwardSlash(String(dirPath || '')).replace(/\/+$/, '')
  const keyDir = normalized || '/'
  const metaFlag = includeMetadata ? '1' : '0'
  // entries contain full urls, so each origin needs its own page
  return `listing:v2:${keyDir}:p${page}:l${limit}:${sortBy}:${direction}:m${metaFlag}:${origin}`
}

/**
 * @param {string} dirPath
 * @param {number} page
 * @param {number} limit
 * @param {string} sortBy
 * @param {string} direction
 * @param {boolean} includeMetadata
 * @param {string} origin
 */
async function getCachedPaginationResult(
  dirPath,
  page,
  limit,
  sortBy,
  direction,
  includeMetadata,
  origin
) {
  try {
    const key = getPaginationCacheKey(
      dirPath,
      page,
      limit,
      sortBy,
      direction,
      includeMetadata,
      origin
    )
    const cached = await redisGetManyJson([key], REDIS_URL)
    const result = cached[key]
    if (result && Array.isArray(result.items)) {
      log.debug('Cache hit for pagination:', { dirPath, page, limit })
      return { items: result.items, totalCount: result.totalCount || 0 }
    }
    return null
  } catch (/** @type {any} */ error) {
    log.debug('Pagination cache read failed:', error?.message)
    return null
  }
}

/**
 * @param {string} dirPath
 * @param {number} page
 * @param {number} limit
 * @param {string} sortBy
 * @param {string} direction
 * @param {boolean} includeMetadata
 * @param {string} origin
 * @param {any[]} items
 * @param {number} totalCount
 */
async function setCachedPaginationResult(
  dirPath,
  page,
  limit,
  sortBy,
  direction,
  includeMetadata,
  origin,
  items,
  totalCount
) {
  try {
    const key = getPaginationCacheKey(
      dirPath,
      page,
      limit,
      sortBy,
      direction,
      includeMetadata,
      origin
    )
    const cacheEntries = {
      [key]: {
        items: items,
        totalCount: totalCount,
      },
    }
    await redisSetMany(cacheEntries, REDIS_URL, REDIS_CACHE_TTL_SECONDS)
  } catch (/** @type {any} */ error) {
    log.debug('Pagination cache write failed:', error?.message)
  }
}

/** @param {string} dirPath */
async function invalidatePaginationCache(dirPath) {
  try {
    const normalized = toForwardSlash(String(dirPath || '')).replace(/\/+$/, '')
    const keyDir = normalized || '/'
    await redisDeletePattern(`listing:v2:${keyDir}:*`, REDIS_URL)
  } catch (/** @type {any} */ error) {
    log.debug('Pagination cache invalidation failed:', error?.message)
  }
}

module.exports = {
  getPaginationCacheKey,
  getCachedPaginationResult,
  setCachedPaginationResult,
  invalidatePaginationCache,
}
