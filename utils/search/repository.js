const log = require('../logHandler')
const File = require('../../models/File')
const Directory = require('../../models/Directory')
const config = require('../../config')
const { isBlockedPath } = require('../file/accessPolicy')

/** @returns {number} */
function getMaxSearchResults() {
  const value = config.MAX_SEARCH_RESULTS
  if (typeof value !== 'number') {
    throw new TypeError('MAX_SEARCH_RESULTS must be a number')
  }
  return value
}

/**
 * Reads until there are enough, so blocked records don't use up the limit.
 *
 * @param {any} model
 * @param {any} query
 */
async function findAllowed(model, query) {
  const max = getMaxSearchResults()
  const records = []
  for await (const record of model.find(query).lean().cursor()) {
    if (await isBlockedPath(record.paths?.relative)) continue
    records.push(record)
    if (records.length === max) break
  }
  return records
}

/**
 * Files and directories share most fields, so each result keeps its type.
 *
 * @param {any} query
 * @param {string} type
 */
async function findLimited(query, type) {
  if (!query) return []
  if (type !== 'file' && type !== 'directory') {
    log.warn('Invalid type for findLimited: %s', type)
    return []
  }
  if (type === 'file') {
    const files = await findAllowed(File, query)
    return files.map((file) => ({ ...file, entryType: type }))
  }
  if (type === 'directory') {
    const directories = await findAllowed(Directory, query)
    return directories.map((directory) => ({ ...directory, entryType: type }))
  }
  log.warn('Unknown type for findLimited: %s', type)
  return []
}

/** @param {string} type @param {any} fileQuery @param {any} dirQuery */
async function fetchResults(type, fileQuery, dirQuery) {
  if (type === 'file' || type === 'uuid' || type === 'hash') {
    return findLimited(fileQuery, 'file')
  }
  if (type === 'directory') {
    return findLimited(dirQuery, 'directory')
  }
  const [filesRes, dirsRes] = await Promise.all([
    findLimited(fileQuery, 'file'),
    findLimited(dirQuery, 'directory'),
  ])
  return [...filesRes, ...dirsRes]
}

module.exports = {
  findLimited,
  fetchResults,
}
