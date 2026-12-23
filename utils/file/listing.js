const path = require('path')
const fs = require('fs').promises
const log = require('../logHandler')
const {
  normalizeString,
  toForwardSlash,
  safeApiPath,
  safePath,
  isPathSafe,
  buildPaths,
  deriveCollectionAuthor,
} = require('../pathUtils')
const { buildUrl, getRequestOrigin } = require('../urlUtils')
const {
  DISALLOWED_DIRS,
  DISALLOWED_FILES,
  STAT_DIRECTORY_SIZE,
  STAT_FILE_SIZE,
  BASE_PATH,
} = /** @type {any} */ (require('../../config'))
const { isSidecarFile } = require('./sidecar')
const { isDisallowedExtension } = require('./typeGuards')
const { getFileMime } = require('./mimeAndHash')
const safeDisallowedDirs = Array.isArray(DISALLOWED_DIRS) ? DISALLOWED_DIRS : []
const safeDisallowedFiles = Array.isArray(DISALLOWED_FILES)
  ? DISALLOWED_FILES
  : []

/**
 * @typedef {{
 *   entry: import('fs').Dirent,
 *   details: {entryPath: string, relativePath: string, stats: import('fs').Stats},
 *   name: string,
 *   type: 'directory' | 'file',
 *   size: number | null,
 *   modified: Date,
 *   created: Date,
 *   order: number
 * }} ListingCandidate
 */

/**
 * @param {boolean} isDirectory
 * @returns
 */
function shouldIncludeSize(isDirectory = false) {
  return isDirectory ? STAT_DIRECTORY_SIZE === true : STAT_FILE_SIZE === true
}

/**
 * @param {import('fs').Stats | null | undefined} stats
 * @param {boolean} [isDirectory]
 */
function getDisplaySize(stats, isDirectory = false) {
  if (!shouldIncludeSize(isDirectory)) return null
  const size = stats?.size
  return typeof size === 'number' && Number.isFinite(size) ? size : null
}

/**
 * @param {import('fs').Stats | null | undefined} stats
 * @param {boolean} [isDirectory]
 */
function getStoredSize(stats, isDirectory = false) {
  const size = getDisplaySize(stats, isDirectory)
  return Number.isFinite(size) ? size : 0
}

/**
 * @param {{ size?: number } | null | undefined} item
 * @param {boolean} [isDirectory]
 */
function getStoredItemSize(item, isDirectory = false) {
  if (!shouldIncludeSize(isDirectory)) return 0
  const size = item?.size
  return Number.isFinite(size) ? size : 0
}

/** @param {string} dirName @param {boolean} [isRoot] */
async function isExcluded(dirName, isRoot = false) {
  if (!dirName) return true
  const normalizeForDir = (/** @type {string} */ s) =>
    normalizeString(s)
      .replace(/^\.*|\.*$|^\/|\/$/g, '')
      .toLowerCase()
  const normalizedName = normalizeForDir(dirName)
  const segments = normalizedName.split(/[\\/]/)
  if (
    safeDisallowedDirs.some((pattern) => {
      const normalizedPattern = normalizeForDir(pattern)
      return isRoot
        ? normalizedName === normalizedPattern
        : segments.includes(normalizedPattern)
    })
  )
    return true
  if (
    safeDisallowedFiles.some((pattern) => {
      if (pattern.startsWith('*.')) {
        return normalizedName.endsWith(pattern.slice(1))
      }
      return (
        normalizedName === pattern.toLowerCase() ||
        normalizedName.includes(pattern.toLowerCase())
      )
    })
  )
    return true
  return false
}

/**
 * @param {any[]} contents
 * @param {string} [sortBy]
 * @param {string} [direction]
 */
function sortContents(contents, sortBy = 'name', direction = 'none') {
  if (!Array.isArray(contents)) return []
  return [...contents].sort((a, b) => compareContents(a, b, sortBy, direction))
}

/**
 * @param {any} a
 * @param {any} b
 * @param {string} sortBy
 * @param {string} direction
 */
function compareContents(a, b, sortBy = 'name', direction = 'none') {
  if (a.type !== b.type) return a.type === 'directory' ? -1 : 1
  if (!direction || direction === 'none') {
    return a.name.localeCompare(b.name, undefined, { numeric: true })
  }
  let comparison = 0
  switch (sortBy) {
    case 'name':
      comparison = a.name.localeCompare(b.name, undefined, { numeric: true })
      break
    case 'modified':
      comparison =
        new Date(a.modified || 0).getTime() -
        new Date(b.modified || 0).getTime()
      break
    case 'type': {
      const extA = (a.name.split('.').pop() || '').toLowerCase()
      const extB = (b.name.split('.').pop() || '').toLowerCase()
      comparison = extA.localeCompare(extB)
      break
    }
    case 'size':
      comparison = (a.size || 0) - (b.size || 0)
      break
    case 'created':
      comparison =
        new Date(a.created || 0).getTime() - new Date(b.created || 0).getTime()
      break
    default:
      comparison = a.name.localeCompare(b.name, undefined, { numeric: true })
  }
  return direction === 'asc' ? comparison : -comparison
}

/** @param {any} query */
function parseSortQuery(query) {
  const allowed = ['name', 'modified', 'type', 'size', 'created']
  if (!query) return { sortBy: 'name', direction: 'none' }
  for (const key of Object.keys(query)) {
    if (allowed.includes(key)) {
      const dir = (query[key] || '').toString().toLowerCase()
      if (dir === 'asc' || dir === 'desc')
        return { sortBy: key, direction: dir }
    }
  }
  return { sortBy: 'name', direction: 'none' }
}

/**
 * @template T, R
 * @param {T[]} items
 * @param {(item: T, index: number) => Promise<R>} mapper
 * @param {number} [concurrency]
 * @returns {Promise<R[]>}
 */
async function mapWithConcurrency(items, mapper, concurrency = 8) {
  const results = new Array(items.length)
  let nextIndex = 0
  const workerCount = Math.min(items.length, Math.max(1, concurrency))
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const index = nextIndex++
        results[index] = await mapper(items[index], index)
      }
    })
  )
  return results
}

/**
 * @param {import('fs').Dirent} entry
 * @param {string} baseDir
 * @param {string} normalizedDir
 * @returns {Promise<{entryPath: string, relativePath: string, stats: import('fs').Stats} | null>}
 */
async function getListingEntryDetails(entry, baseDir, normalizedDir) {
  if (!entry) return null
  try {
    if (
      (await isExcluded(entry.name)) ||
      (entry.isFile() && isSidecarFile(entry.name)) ||
      DISALLOWED_DIRS.includes(entry.name) ||
      (entry.isFile() &&
        (DISALLOWED_FILES.includes(entry.name) ||
          isDisallowedExtension(entry.name)))
    ) {
      log.info(`Excluded entry: ${entry.name}`)
      return null
    }
    const entryPath = safePath(baseDir, entry.name)
    if (!entryPath || !isPathSafe(entryPath, normalizedDir)) return null
    let stats
    try {
      stats = await fs.stat(entryPath)
    } catch {
      return null
    }
    const relativePath = toForwardSlash(path.relative(normalizedDir, entryPath))
    return { entryPath, relativePath, stats }
  } catch (error) {
    log.error('Error preparing listing entry:', error)
    return null
  }
}

/**
 * @param {import('fs').Dirent} entry
 * @param {string} baseDir
 * @param {string} normalizedDir
 * @param {import('express').Request} req
 * @param {boolean} [includeMime]
 * @param {Record<string, any> | null} [fileMetadataMap]
 * @param {{entryPath: string, relativePath: string, stats: import('fs').Stats} | null} [listingDetails]
 */
async function formatListingEntry(
  entry,
  baseDir,
  normalizedDir,
  req,
  includeMime = false,
  fileMetadataMap = null,
  listingDetails = null
) {
  if (!entry) return null
  try {
    const details =
      listingDetails ||
      (await getListingEntryDetails(entry, baseDir, normalizedDir))
    if (!details) return null
    const { entryPath, relativePath, stats } = details
    const size = getDisplaySize(stats, entry.isDirectory())
    const mtime = stats.mtime
    const ctime = stats.birthtime
    const { collection, author } = deriveCollectionAuthor(relativePath)
    const paths = /** @type {any} */ (
      buildPaths(baseDir, relativePath, BASE_PATH) || {}
    )
    const fullPath =
      paths.remote || safeApiPath(`${BASE_PATH}/api/files`, relativePath)
    const url = buildUrl(await getRequestOrigin(req), fullPath)
    let fileUuid = null
    let fileHash = null
    let fileSidecar = null
    let fileMime = null
    if (!entry.isDirectory() && fileMetadataMap) {
      fileUuid = fileMetadataMap[relativePath]?.uuid || null
      fileHash = fileMetadataMap[relativePath]?.hash || null
      fileSidecar = fileMetadataMap[relativePath]?.sidecar || null
      fileMime = fileMetadataMap[relativePath]?.mime || null
    }
    const result = /** @type {{
      name: string,
      type: string,
      size: number | null,
      modified: Date,
      created: Date,
      path: string,
      url: string,
      collection: string | null,
      author: string | null,
      uuid?: string | null,
      hash?: string | null,
      sidecar?: Record<string, any> | null,
      mime?: string | null,
    }} */ ({
      name: entry.name,
      type: /** @type {'directory' | 'file'} */ (
        entry.isDirectory() ? 'directory' : 'file'
      ),
      size,
      modified: mtime,
      created: ctime,
      path: fullPath,
      url,
      collection,
      author,
      ...(entry.isDirectory()
        ? {}
        : { uuid: fileUuid, hash: fileHash, sidecar: fileSidecar }),
    })
    if (includeMime && !entry.isDirectory()) {
      result.mime = fileMime || (await getFileMime(entryPath))
    }
    return result
  } catch (error) {
    log.error('Error formatting listing entry:', error)
    return null
  }
}

/**
 * Streams a directory and retains only the sorted prefix needed for one page.
 *
 * @param {string} directoryPath
 * @param {string} baseDir
 * @param {string} normalizedDir
 * @param {number} start
 * @param {number} limit
 * @param {string} sortBy
 * @param {string} direction
 * @returns {Promise<{totalCount: number, candidates: ListingCandidate[]}>}
 */
async function getDirectoryPageCandidates(
  directoryPath,
  baseDir,
  normalizedDir,
  start,
  limit,
  sortBy,
  direction
) {
  const validStart = Number.isSafeInteger(start) && start >= 0
  const capacity =
    validStart && Number.isSafeInteger(start + limit) ? start + limit : 0
  /** @type {ListingCandidate[]} */
  const heap = []
  let totalCount = 0
  let order = 0
  /** @param {ListingCandidate} a @param {ListingCandidate} b */
  const compare = (a, b) =>
    compareContents(a, b, sortBy, direction) || a.order - b.order

  /** @param {number} index */
  function siftUp(index) {
    while (index > 0) {
      const parent = Math.floor((index - 1) / 2)
      if (compare(heap[index], heap[parent]) <= 0) break
      ;[heap[index], heap[parent]] = [heap[parent], heap[index]]
      index = parent
    }
  }

  /** @param {number} index */
  function siftDown(index) {
    while (true) {
      const left = index * 2 + 1
      const right = left + 1
      let largest = index
      if (left < heap.length && compare(heap[left], heap[largest]) > 0) {
        largest = left
      }
      if (right < heap.length && compare(heap[right], heap[largest]) > 0) {
        largest = right
      }
      if (largest === index) break
      ;[heap[index], heap[largest]] = [heap[largest], heap[index]]
      index = largest
    }
  }

  /** @param {import('fs').Dirent[]} entries */
  async function processBatch(entries) {
    const firstOrder = order
    order += entries.length
    const candidates = await Promise.all(
      entries.map(async (entry, index) => {
        const details = await getListingEntryDetails(
          entry,
          baseDir,
          normalizedDir
        )
        if (!details) return null
        return {
          entry,
          details,
          name: entry.name,
          type: /** @type {'directory' | 'file'} */ (
            entry.isDirectory() ? 'directory' : 'file'
          ),
          size: getDisplaySize(details.stats, entry.isDirectory()),
          modified: details.stats.mtime,
          created: details.stats.birthtime,
          order: firstOrder + index,
        }
      })
    )
    for (const candidate of candidates) {
      if (!candidate) continue
      totalCount += 1
      if (!capacity) continue
      if (heap.length < capacity) {
        heap.push(candidate)
        siftUp(heap.length - 1)
      } else if (compare(candidate, heap[0]) < 0) {
        heap[0] = candidate
        siftDown(0)
      }
    }
  }

  const directory = await fs.opendir(directoryPath)
  let batch = []
  for await (const entry of directory) {
    batch.push(entry)
    if (batch.length === 8) {
      await processBatch(batch)
      batch = []
    }
  }
  if (batch.length) await processBatch(batch)

  const candidates = heap.sort(compare)
  return {
    totalCount,
    candidates: validStart ? candidates.slice(start, start + limit) : [],
  }
}

module.exports = {
  shouldIncludeSize,
  getDisplaySize,
  getStoredSize,
  getStoredItemSize,
  sortContents,
  compareContents,
  parseSortQuery,
  mapWithConcurrency,
  getListingEntryDetails,
  formatListingEntry,
  getDirectoryPageCandidates,
  isExcluded,
}
