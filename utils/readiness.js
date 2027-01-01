const { setTimeout: sleep } = require('timers/promises')
const mongoose = require('mongoose')
const log = require('./logHandler')
const { getSessionStoreKind } = require('./sessionStore')
const { ensureRedisClient } = require('./db/redisClient')
const { REDIS_URL } = /** @type {any} */ (require('../config'))

// probes usually give up after a few seconds
const READY_TIMEOUT_MS = 2000

async function pingMongo() {
  const db = mongoose.connection.db
  if (!db) throw new Error('not connected')
  await db.command({ ping: 1 })
}

async function pingRedis() {
  const client = await ensureRedisClient(REDIS_URL)
  if (!client) throw new Error('not connected')
  await client.ping()
}

/** @param {string} name @param {() => Promise<void>} ping */
async function isReachable(name, ping) {
  const deadline = sleep(READY_TIMEOUT_MS, undefined, { ref: false }).then(
    () => {
      throw new Error(`no answer in ${READY_TIMEOUT_MS}ms`)
    }
  )
  try {
    await Promise.race([ping(), deadline])
    return true
  } catch (error) {
    log.warn(
      `${name} is unreachable:`,
      error instanceof Error ? error.message : error
    )
    return false
  }
}

/** @returns {Promise<string[]>} the databases that requests can't be served without */
async function unreachableDatabases() {
  const checks = [{ name: 'MongoDB', ping: pingMongo }]
  // redis only matters once the sessions are in it, caching does without
  if (getSessionStoreKind() === 'redis') {
    checks.push({ name: 'Redis', ping: pingRedis })
  }
  const reachable = await Promise.all(
    checks.map(({ name, ping }) => isReachable(name, ping))
  )
  return checks.filter((check, i) => !reachable[i]).map(({ name }) => name)
}

module.exports = { unreachableDatabases }
