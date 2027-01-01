const { MONGODB_TIMEOUT } = /** @type {any} */ (require('../../config'))

// for every client. the driver otherwise waits 30s for a server that is down,
// and over a minute for one that has stopped answering
const mongoOptions = {
  serverSelectionTimeoutMS: MONGODB_TIMEOUT,
  connectTimeoutMS: MONGODB_TIMEOUT,
}

module.exports = { mongoOptions }
