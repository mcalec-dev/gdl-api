const pMap = require('p-map').default
const { formatListingEntry, getDirectoryPageCandidates } = require('./listing')
const { batchFetchFileMetadata } = require('./metadataCache')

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

module.exports = {
  parseCacheQuery,
  setPaginationHeaders,
  getPaginatedDirectoryContents,
}
