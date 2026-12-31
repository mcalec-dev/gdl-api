const { IMAGE_CONCURRENCY } = /** @type {any} */ (require('../../config'))

// waiting requests cost little, but they shouldn't pile up without end
const MAX_WAITING = 200
const limit = Math.max(1, IMAGE_CONCURRENCY)
let running = 0
/** @type {(() => void)[]} */
const waiting = []

/**
 * Runs an image task when a slot is free, so a burst of requests can't use all
 * the memory, or all the threads that sharp shares with file access.
 *
 * @template T
 * @param {() => Promise<T>} task
 * @returns {Promise<T>}
 */
async function queueImageTask(task) {
  if (running < limit) {
    running += 1
  } else if (waiting.length < MAX_WAITING) {
    await new Promise((resolve) => waiting.push(() => resolve(undefined)))
  } else {
    throw Object.assign(new Error('Too many images are being processed'), {
      status: 503,
    })
  }
  try {
    return await task()
  } finally {
    // a waiting task takes over the slot
    const next = waiting.shift()
    if (next) next()
    else running -= 1
  }
}

module.exports = { queueImageTask }
