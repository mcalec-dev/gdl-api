const path = require('path')
const { invalidateFileMetadataCache } = require('./metadataCache')
const { invalidatePaginationCache } = require('./paginationCache')

/**
 * @param {string} localPath
 * @param {string} relativePath
 * @param {boolean} [isDirectory]
 */
async function invalidatePathCaches(
  localPath,
  relativePath,
  isDirectory = false
) {
  const invalidations = [invalidatePaginationCache(path.dirname(localPath))]
  if (isDirectory) {
    invalidations.push(invalidatePaginationCache(localPath))
  } else {
    invalidations.push(invalidateFileMetadataCache(relativePath))
  }
  await Promise.all(invalidations)
}

module.exports = { invalidatePathCaches }
