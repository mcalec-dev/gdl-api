const fs = require('fs').promises
const path = require('path')
const pMap = require('p-map').default
const { BASE_DIR, PAGINATION_LIMIT } = /** @type {any} */ (
  require('../../config')
)
const log = require('../logHandler')
const sendResponse = require('../resUtils')
const { toForwardSlash } = require('../pathUtils')
const { getRequestOrigin } = require('../urlUtils')
const {
  formatListingEntry,
  getDirectoryPageCandidates,
  parseSortQuery,
  sortContents,
} = require('./listing')
const { batchFetchFileMetadata } = require('./metadataCache')
const {
  getCachedPaginationResult,
  setCachedPaginationResult,
} = require('./paginationCache')

/**
 * @param {unknown} cacheQuery
 * @returns {{isValid: boolean, useCache: boolean}}
 */
function parseCacheQuery(cacheQuery) {
  if (cacheQuery === undefined) {
    return { isValid: true, useCache: true }
  }
  if (typeof cacheQuery !== 'string') {
    return { isValid: false, useCache: true }
  }
  const normalized = cacheQuery.trim().toLowerCase()
  if (normalized === 'true') {
    return { isValid: true, useCache: true }
  }
  if (normalized === 'false') {
    return { isValid: true, useCache: false }
  }
  return { isValid: false, useCache: true }
}

/**
 * @param {import('express').Response} res
 * @param {number} totalCount
 * @param {number} page
 * @param {number} limit
 * @returns {void}
 */
function setPaginationHeaders(res, totalCount, page, limit) {
  const safeTotal = Number.isFinite(totalCount) ? Math.max(0, totalCount) : 0
  const safePage = Number.isFinite(page) && page > 0 ? page : 1
  const safeLimit = Number.isFinite(limit) && limit > 0 ? limit : 1
  const pageCount =
    safeTotal > 0 ? Math.max(1, Math.ceil(safeTotal / safeLimit)) : 1
  const hasMore = safeTotal > safePage * safeLimit
  res.set('X-Total-Count', String(safeTotal))
  res.set('X-Has-More', String(hasMore))
  res.set('X-Page-Count', String(pageCount))
  const [, query = ''] = res.req.originalUrl.split(/\?(.*)/)
  const pageLink = (/** @type {number} */ target) => {
    const params = new URLSearchParams(query)
    params.set('page', String(target))
    return `?${params}`
  }
  if (safePage > 1) {
    res.links({ prev: pageLink(Math.min(safePage - 1, pageCount)) })
  }
  if (hasMore) res.links({ next: pageLink(safePage + 1) })
}

/**
 * @param {string} directoryPath
 * @param {string} baseDir
 * @param {string} normalizedDir
 * @param {import('express').Request} req
 * @param {string} sortBy
 * @param {string} direction
 * @param {number} page
 * @param {number} limit
 * @param {boolean} includeMime
 * @param {boolean} useCache
 * @returns {Promise<{items: Array<Record<string, any>>, totalCount: number}>}
 */
async function getPaginatedDirectoryContents(
  directoryPath,
  baseDir,
  normalizedDir,
  req,
  sortBy,
  direction,
  page,
  limit,
  includeMime,
  useCache
) {
  const start = (page - 1) * limit
  const { candidates, totalCount } = await getDirectoryPageCandidates(
    directoryPath,
    baseDir,
    normalizedDir,
    start,
    limit,
    sortBy,
    direction
  )
  const filePaths = candidates
    .filter((candidate) => candidate.entry.isFile())
    .map((candidate) => candidate.details.relativePath)
  const metadataMap =
    filePaths.length > 0
      ? await batchFetchFileMetadata(filePaths, { useCache })
      : {}
  const formatted = await pMap(
    candidates,
    (candidate) =>
      formatListingEntry(
        candidate.entry,
        baseDir,
        normalizedDir,
        req,
        includeMime,
        metadataMap,
        candidate.details
      ),
    { concurrency: 8 }
  )
  return {
    items: formatted.filter((item) => item !== null),
    totalCount,
  }
}

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {string} directory
 * @param {{ useCache: boolean, includeMime: boolean, shouldFetchMetadata: boolean }} options
 */
async function sendDirectoryListing(req, res, directory, options) {
  const { useCache, includeMime, shouldFetchMetadata } = options
  const baseDir = path.resolve(BASE_DIR)
  const { sortBy, direction } = parseSortQuery(req.query)
  // the api spec check turns these into numbers, but only on documented urls
  const limitRaw = parseInt(String(req.query.limit || ''), 10)
  const pageRaw = parseInt(String(req.query.page || ''), 10)
  const hasPagination = limitRaw > 0
  const limit = hasPagination
    ? Math.min(limitRaw, PAGINATION_LIMIT)
    : PAGINATION_LIMIT
  const page = pageRaw >= 1 ? pageRaw : 1
  if (hasPagination) {
    const origin = await getRequestOrigin(req)
    const cached = useCache
      ? await getCachedPaginationResult(
          directory,
          page,
          limit,
          sortBy,
          direction,
          shouldFetchMetadata,
          origin
        )
      : null
    if (cached) {
      log.debug('Returning cached pagination result for directory:', directory)
      setPaginationHeaders(res, cached.totalCount || 0, page, limit)
      return sendResponse(res, 200).json(cached.items)
    }
    const { items, totalCount } = await getPaginatedDirectoryContents(
      directory,
      directory,
      baseDir,
      req,
      sortBy,
      direction,
      page,
      limit,
      includeMime,
      useCache
    )
    log.debug(`Found ${totalCount} entries in directory`)
    setPaginationHeaders(res, totalCount, page, limit)
    if (useCache) {
      await setCachedPaginationResult(
        directory,
        page,
        limit,
        sortBy,
        direction,
        shouldFetchMetadata,
        origin,
        items,
        totalCount
      )
    }
    return sendResponse(res, 200).json(items)
  }
  let entries
  try {
    entries = await fs.readdir(directory, { withFileTypes: true })
    log.debug(`Found ${entries.length} entries in directory`)
  } catch (error) {
    log.error('Failed to read directory:', error)
    return sendResponse(res, 500)
  }
  // metadata is stored by the path from BASE_DIR, not by file name
  const filePaths = entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      toForwardSlash(path.relative(baseDir, path.join(directory, entry.name)))
    )
  const metadataMap =
    filePaths.length > 0
      ? await batchFetchFileMetadata(filePaths, { useCache })
      : {}
  const items = await pMap(
    entries,
    (entry) =>
      formatListingEntry(
        entry,
        directory,
        baseDir,
        req,
        includeMime,
        metadataMap
      ),
    { concurrency: 8 }
  )
  return sendResponse(res, 200).json(
    sortContents(items.filter(Boolean), sortBy, direction)
  )
}

module.exports = {
  parseCacheQuery,
  setPaginationHeaders,
  getPaginatedDirectoryContents,
  sendDirectoryListing,
}
