const {
  redisGet,
  redisSet,
  redisDel,
  redisDeletePattern,
} = require('./db/redisClient')
const { REDIS_URL } = /** @type {any} */ (require('../config'))
const log = require('./logHandler')
const CACHE_PREFIX = 'gdl-api:cache:'

/** @param {string} key @returns {string} */
function cacheKey(key) {
  return `${CACHE_PREFIX}${key}`
}

/**
 * @template T
 * @param {string} key
 * @param {number} ttlSeconds
 * @param {() => Promise<T>} fn
 * @returns {Promise<T>}
 */
async function wrap(key, ttlSeconds, fn) {
  const cached = await redisGet(cacheKey(key), REDIS_URL)
  if (cached !== null) {
    try {
      return JSON.parse(cached)
    } catch (error) {
      log.warn(`[cache] read failed for ${key}:`, error)
    }
  }
  const value = await fn()
  await redisSet(cacheKey(key), value, REDIS_URL, ttlSeconds)
  return value
}

/** @param {string} key */
async function del(key) {
  await redisDel(cacheKey(key), REDIS_URL)
}

/** @param {string} prefix */
async function delPattern(prefix) {
  await redisDeletePattern(`${cacheKey(prefix)}*`, REDIS_URL)
}

/** @returns {Promise<void>} */
async function purge() {
  await delPattern('')
}

module.exports = { wrap, del, delPattern, purge }
