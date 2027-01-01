const { setTimeout: sleep } = require('timers/promises')
const { createClient } = require('redis')
const log = require('../logHandler')

/** @import { RedisClient } from '../types' */

// how long the server waits for redis before it starts with mongodb only
const CONNECT_WAIT_MS = 5000

/** @type {RedisClient | null} */
let redisClient = null
/** @type {Promise<unknown> | null} */
let connectPromise = null

/** @param {string} redisUrl */
function createRedisClient(redisUrl) {
  /** @type {RedisClient} */
  // the 5s command timeout otherwise stops once a command is sent, so a server
  // that stops answering holds requests for ever
  const client = createClient({
    url: redisUrl,
    commandOptions: { rejectInFlight: true },
  })
  let lastError = ''
  client.on('error', (/** @type {any} */ error) => {
    const message = error?.message || error?.code || 'unknown error'
    // the client retries every two seconds, so log the same error once
    if (message === lastError) return
    lastError = message
    log.warn('Redis client error, falling back to MongoDB:', message)
  })
  client.on('ready', () => {
    lastError = ''
    log.info('Redis connected')
  })
  return client
}

/** @param {string | null | undefined} redisUrl */
async function ensureRedisClient(redisUrl) {
  try {
    if (!redisUrl) return null
    redisClient ??= createRedisClient(redisUrl)
    if (!redisClient.isOpen) {
      // connect() retries until it works, so only wait a while for it
      connectPromise = Promise.race([
        redisClient.connect(),
        sleep(CONNECT_WAIT_MS, undefined, { ref: false }),
      ]).catch(() => undefined)
    }
    await connectPromise
    return redisClient?.isReady ? redisClient : null
  } catch (/** @type {any} */ error) {
    log.warn(
      'Redis unavailable in ensureRedisClient, using MongoDB fallback:',
      error?.message
    )
    return null
  }
}

/** @returns {Promise<void>} */
async function closeRedisClient() {
  const client = redisClient
  redisClient = null
  connectPromise = null
  if (!client) {
    return
  }
  try {
    // quit() waits for an answer, which never comes while redis is offline
    if (client.isReady) await client.quit()
    else client.destroy()
  } catch (/** @type {any} */ error) {
    log.warn('Redis client shutdown failed:', error?.message)
  }
}

/**
 * @template T
 * @param {string | null | undefined} redisUrl
 * @param {(client: import('redis').RedisClientType) => Promise<T>} operation
 * @param {T} fallback
 */
async function withRedisClient(redisUrl, operation, fallback) {
  const client = await ensureRedisClient(redisUrl)
  if (!client) return fallback
  return operation(client)
}
/** @param {string} key @param {string | null | undefined} redisUrl */
async function redisGet(key, redisUrl) {
  try {
    return await withRedisClient(redisUrl, (client) => client.get(key), null)
  } catch (/** @type {any} */ error) {
    log.debug(
      `Redis GET failed for key ${key}, using MongoDB fallback:`,
      error?.message
    )
    return null
  }
}

/**
 * Reads several JSON objects at once, missing and broken ones are left out.
 *
 * @param {string[]} keys
 * @param {string | null | undefined} redisUrl
 */
async function redisGetManyJson(keys, redisUrl) {
  const results = /** @type {Record<string, any>} */ ({})
  if (keys.length === 0) return results
  try {
    const values = await withRedisClient(
      redisUrl,
      (client) => client.mGet(keys),
      []
    )
    values.forEach((value, index) => {
      if (!value) return
      try {
        const parsed = JSON.parse(value)
        if (parsed && typeof parsed === 'object') {
          results[keys[index]] = parsed
        }
      } catch {
        log.debug('Failed to parse cached JSON value for key:', keys[index])
      }
    })
  } catch (/** @type {any} */ error) {
    log.debug('Redis MGET failed, using MongoDB fallback:', error?.message)
  }
  return results
}

/** @param {Record<string, any>} entries @param {string | null | undefined} redisUrl @param {number | null | undefined} ttlSeconds */
async function redisSetMany(entries, redisUrl, ttlSeconds) {
  const records = Object.entries(entries)
  if (records.length === 0) return
  try {
    const ttl =
      typeof ttlSeconds === 'number' && ttlSeconds > 0 ? ttlSeconds : 300
    await withRedisClient(
      redisUrl,
      (client) =>
        Promise.all(
          records.map(([key, value]) =>
            client.setEx(key, ttl, JSON.stringify(value))
          )
        ),
      undefined
    )
  } catch (/** @type {any} */ error) {
    log.warn(
      `Redis SET failed for ${records[0][0]} (${records.length} in total), continuing with MongoDB truth:`,
      error?.message
    )
  }
}

/** @param {string} key @param {any} value @param {string | null | undefined} redisUrl @param {number | null | undefined} ttlSeconds */
async function redisSet(key, value, redisUrl, ttlSeconds) {
  await redisSetMany({ [key]: value }, redisUrl, ttlSeconds)
}

/** @param {string} key @param {string | null | undefined} redisUrl */
async function redisDel(key, redisUrl) {
  try {
    if (!key) return
    await withRedisClient(redisUrl, (client) => client.del(key), undefined)
  } catch (/** @type {any} */ error) {
    log.warn(`Redis DEL failed for key ${key}:`, error?.message)
    return
  }
}

/** @param {string} pattern @param {string | null | undefined} redisUrl */
async function redisDeletePattern(pattern, redisUrl) {
  try {
    await withRedisClient(
      redisUrl,
      async (client) => {
        for await (const scanPage of client.scanIterator({
          MATCH: pattern,
        })) {
          if (scanPage.length > 0) await client.del(scanPage)
        }
      },
      undefined
    )
  } catch (/** @type {any} */ error) {
    log.warn(`Redis key invalidation failed for ${pattern}:`, error?.message)
    return
  }
}

/** @param {string} collection @param {string | null | undefined} redisUrl */
async function redisDeleteCollectionKeys(collection, redisUrl) {
  return redisDeletePattern(`${collection}:*`, redisUrl)
}

module.exports = {
  ensureRedisClient,
  closeRedisClient,
  withRedisClient,
  redisGet,
  redisGetManyJson,
  redisSet,
  redisSetMany,
  redisDel,
  redisDeletePattern,
  redisDeleteCollectionKeys,
}
