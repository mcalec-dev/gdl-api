const path = require('path')
const fs = require('fs').promises
const { isDeepStrictEqual } = require('node:util')
const uuid = require('uuid')
const log = require('../logHandler')
const cache = require('../cache')
const {
  normalizePath,
  toForwardSlash,
  buildPaths,
  deriveCollectionAuthor,
  pathExists,
  isEmptyFolder,
} = require('../pathUtils')
const { BASE_DIR, BASE_PATH, UPSERT_ON_ACCESS, STAT_FILE_SIZE } =
  /** @type {any} */ (require('../../config'))
const Directory = require('../../models/Directory')
const File = require('../../models/File')
const { getStoredSize } = require('./listing')
const { getFileMime, calculateFileHash } = require('./mimeAndHash')
const { readSidecarFile, isSidecarObject } = require('./sidecar')
const { invalidatePathCaches } = require('./cacheInvalidation')
const { buildSearchText } = require('../search/searchText')
const HASH_PENDING_META_KEY = '__gdlHashPending'

/** @param {unknown} hash */
function isValidFileHash(hash) {
  return typeof hash === 'string' && hash.length > 0 && hash !== 'unavailable'
}

/** @param {any} record */
function isFileHashPending(record) {
  return record?.meta?.[HASH_PENDING_META_KEY] === true
}

/** @param {any} metadata @param {boolean} pending */
function withHashPending(metadata, pending) {
  const result =
    metadata && typeof metadata === 'object' && !Array.isArray(metadata)
      ? { ...metadata }
      : {}
  if (pending) result[HASH_PENDING_META_KEY] = true
  else delete result[HASH_PENDING_META_KEY]
  return result
}

/** @param {any} record @param {import('fs').Stats} stats */
function isFileUnchanged(record, stats) {
  const modified = record?.modified ? new Date(record.modified) : null
  if (!modified || modified.getTime() !== stats.mtime.getTime()) return false
  return STAT_FILE_SIZE !== true || record.size === stats.size
}

/** @param {string} relativePath */
async function getExistingFileEntry(relativePath) {
  return File.findOne({ 'paths.relative': relativePath })
}

/** @param {any} record @param {Record<string, any>} update */
function hasChangedFields(record, update) {
  return Object.entries(update).some(([key, value]) => {
    const stored =
      typeof record.get === 'function' ? record.get(key) : record[key]
    const current =
      stored && typeof stored.toObject === 'function'
        ? stored.toObject()
        : stored
    return !isDeepStrictEqual(current, value)
  })
}

/** @type {Promise<void> | null} */
let fileNameIndexNormalizationPromise = null

/** @returns {Promise<void>} */
async function ensureFileNameIndexAllowsDuplicates() {
  if (fileNameIndexNormalizationPromise) {
    return fileNameIndexNormalizationPromise
  }
  fileNameIndexNormalizationPromise = (async () => {
    try {
      const collection = File.collection
      if (!collection) return
      const indexes = await collection.indexes()
      const uniqueNameIndex = indexes.find(
        (index) => index?.key?.name === 1 && index?.unique === true
      )
      if (uniqueNameIndex?.name) {
        await collection.dropIndex(uniqueNameIndex.name)
        log.warn(
          `Dropped stale unique file name index: ${uniqueNameIndex.name}`
        )
      }
      const hasNonUniqueNameIndex = indexes.some(
        (index) => index?.key?.name === 1 && index?.unique !== true
      )
      if (!hasNonUniqueNameIndex) {
        await collection.createIndex({ name: 1 }, { name: 'name_1' })
      }
    } catch (/** @type {any} */ error) {
      log.warn('Failed to normalize File.name index:', error?.message)
    }
  })()
  return fileNameIndexNormalizationPromise
}

/** @param {any} dirObj */
async function upsertDirectoryEntry(dirObj) {
  if (
    dirObj.paths.relative === '' ||
    dirObj.paths.relative === '/' ||
    dirObj.paths.local === normalizePath(BASE_DIR)
  ) {
    log.info('Excluded root directory from upsert')
    return { result: null, isNew: false }
  }
  if (!dirObj || !dirObj.paths || !dirObj.paths.relative) {
    log.warn('Invalid directory object for upsert:', dirObj)
    return { result: null, isNew: false }
  }
  try {
    const filter = { 'paths.relative': dirObj.paths.relative }
    let existing = await Directory.findOne(filter)
    if (!existing) {
      const createdDirectory = await Directory.findOneAndUpdate(
        filter,
        {
          $set: {
            ...dirObj,
            paths: {
              local: dirObj.paths.local || null,
              relative: dirObj.paths.relative || null,
              remote: dirObj.paths.remote || null,
            },
            uuid: dirObj.uuid || uuid.v4() || null,
            size: dirObj.size || 0,
            created: dirObj.created || new Date(),
            modified: dirObj.modified || new Date(),
          },
        },
        {
          upsert: true,
          returnDocument: 'after',
        }
      )
      await invalidatePathCaches(
        dirObj.paths.local,
        dirObj.paths.relative,
        true
      )
      return { result: createdDirectory, isNew: true, updated: true }
    } else {
      const update = {
        ...dirObj,
        paths: {
          local: dirObj.paths.local || existing.paths?.local || null,
          relative: dirObj.paths.relative || existing.paths?.relative || null,
          remote: dirObj.paths.remote || existing.paths?.remote || null,
        },
        uuid: existing.uuid || uuid.v4() || null,
        size: dirObj.size ?? existing.size ?? 0,
        tags:
          Array.isArray(dirObj.tags) && dirObj.tags.length
            ? dirObj.tags
            : existing.tags || [],
        meta: { ...(existing.meta || {}), ...(dirObj.meta || {}) },
        modified: dirObj.modified || existing.modified || new Date(),
      }
      if (!hasChangedFields(existing, update)) {
        return { result: existing, isNew: false, updated: false }
      }
      existing = await Directory.findOneAndUpdate(
        filter,
        { $set: update },
        { returnDocument: 'after' }
      )
      await invalidatePathCaches(
        dirObj.paths.local,
        dirObj.paths.relative,
        true
      )
      return { result: existing, isNew: false, updated: true }
    }
  } catch (/** @type {any} */ error) {
    log.error('Error upserting directory entry:', {
      path: dirObj.paths?.relative,
      error: error.message,
    })
    return { result: null, isNew: false }
  }
}

/**
 * @param {any} fileObj
 * @param {boolean} [returnStats=false]
 * @param {{ existing?: any, skipHash?: boolean, replaceHash?: boolean }} [options]
 */
async function upsertFileEntry(fileObj, returnStats = false, options = {}) {
  if (!fileObj || !fileObj.paths || !fileObj.paths.relative) {
    log.debug('Invalid file object for upsert:', fileObj)
    return null
  }
  try {
    await ensureFileNameIndexAllowsDuplicates()
    const filter = { 'paths.relative': fileObj.paths.relative }
    let existing = options.existing || (await File.findOne(filter))
    let hash = fileObj.hash
    if (!hash && !existing && !options.skipHash) {
      try {
        hash = await calculateFileHash(fileObj.paths.local)
      } catch (/** @type {any} */ error) {
        log.error('Failed to generate hash for file:', {
          path: fileObj.paths?.relative,
          error: error.message,
        })
        hash = null
      }
    }
    if (!existing) {
      const record = {
        ...fileObj,
        paths: {
          local: fileObj.paths.local || null,
          relative: fileObj.paths.relative || null,
          remote: fileObj.paths.remote || null,
        },
        uuid: fileObj.uuid || uuid.v4() || null,
        size: fileObj.size || 0,
        type: fileObj.type || null,
        collection: fileObj.collection || null,
        mime: fileObj.mime || null,
        hash: hash || null,
        created: fileObj.created || null,
        modified: fileObj.modified || null,
        meta: { ...fileObj.meta },
        sidecar: isSidecarObject(fileObj.sidecar) ? fileObj.sidecar : null,
      }
      const createdFile = await File.findOneAndUpdate(
        filter,
        { $set: { ...record, searchText: buildSearchText(record) } },
        {
          upsert: true,
          returnDocument: 'after',
        }
      )
      await invalidatePathCaches(fileObj.paths.local, fileObj.paths.relative)
      return returnStats
        ? { result: createdFile, isNew: true, updated: true }
        : createdFile
    } else {
      const hashVerified =
        options.replaceHash !== false && isValidFileHash(hash)
      const update = {
        ...fileObj,
        paths: {
          local: fileObj.paths.local || existing.paths?.local || null,
          relative: fileObj.paths.relative || existing.paths?.relative || null,
          remote: fileObj.paths.remote || existing.paths?.remote || null,
        },
        uuid: existing.uuid || uuid.v4() || null,
        size: hashVerified
          ? (fileObj.size ?? existing.size ?? 0)
          : existing.size,
        type: fileObj.type || existing.type || null,
        collection: fileObj.collection || existing.collection || null,
        author: fileObj.author || existing.author || null,
        mime: fileObj.mime || existing.mime || null,
        hash: hashVerified ? hash : existing.hash || hash || null,
        modified: hashVerified
          ? (fileObj.modified ?? existing.modified ?? null)
          : existing.modified,
        meta: { ...(existing.meta || {}), ...(fileObj.meta || {}) },
        sidecar: isSidecarObject(fileObj.sidecar)
          ? fileObj.sidecar
          : existing.sidecar || null,
      }
      if (hashVerified) delete update.meta[HASH_PENDING_META_KEY]
      if (!hasChangedFields(existing, update)) {
        return returnStats
          ? { result: existing, isNew: false, updated: false }
          : existing
      }
      const stored = existing.toObject?.() ?? existing
      const searchText = buildSearchText({ ...stored, ...update })
      existing = await File.findOneAndUpdate(
        filter,
        { $set: { ...update, searchText } },
        { returnDocument: 'after' }
      )
      await invalidatePathCaches(fileObj.paths.local, fileObj.paths.relative)
      return returnStats
        ? { result: existing, isNew: false, updated: true }
        : existing
    }
  } catch (/** @type {any} */ error) {
    log.error('Error upserting file entry:', {
      path: fileObj.paths?.relative,
      error: error.message,
    })
  }
}

/** @param {string} realPath */
async function upsertAccessedItem(realPath) {
  if (!UPSERT_ON_ACCESS) return null
  if (!realPath) {
    log.debug('No path provided for upsert')
    return null
  }
  try {
    const stats = await fs.stat(realPath)
    const name = path.basename(realPath)
    const relative = toForwardSlash(
      path.relative(path.resolve(BASE_DIR), realPath)
    )
    const paths = buildPaths(BASE_DIR, relative, BASE_PATH)
    const remote = paths?.remote
    const local = paths?.local || normalizePath(realPath)
    let result = null
    if (stats.isDirectory()) {
      try {
        const { collection, author } = deriveCollectionAuthor(relative)
        result = await upsertDirectoryEntry({
          name,
          paths: {
            local,
            relative,
            remote,
          },
          size: getStoredSize(stats, true),
          collection,
          author,
          tags: [],
          created: stats.birthtime,
          modified: stats.mtime,
        })
      } catch (/** @type {any} */ error) {
        log.error('Failed to upsert directory:', {
          path: relative,
          error: error.message,
        })
      }
    }
    if (stats.isFile()) {
      const existing = await getExistingFileEntry(relative)
      if (existing && isFileUnchanged(existing, stats)) return existing
      const meta = withHashPending(existing?.meta || {}, Boolean(existing))
      const hash = existing?.hash || null
      try {
        const pathParts = relative ? relative.split('/').filter(Boolean) : []
        const collection = pathParts.length > 0 ? pathParts[0] : ''
        const author = pathParts.length > 1 ? pathParts[1] : ''
        const sidecar = await readSidecarFile(realPath)
        result = await upsertFileEntry(
          {
            name,
            paths: {
              local,
              relative,
              remote,
            },
            size: getStoredSize(stats, false),
            type: 'file',
            collection: collection,
            author: author,
            mime: await getFileMime(realPath),
            created: stats.birthtime,
            modified: stats.mtime,
            hash,
            meta,
            sidecar,
          },
          false,
          {
            existing,
            skipHash: true,
            replaceHash: false,
          }
        )
      } catch (/** @type {any} */ error) {
        log.error('Failed to upsert file:', {
          path: relative,
          error: error.message,
        })
      }
    }
    return result
  } catch (/** @type {any} */ error) {
    log.error('Error accessing or upserting item:', {
      path: realPath,
      error: error.message,
    })
  }
}

/**
 * @param {string} realPath
 * @param {boolean} [isDirectory]
 */
async function deleteEntry(realPath, isDirectory) {
  if (!realPath) return
  try {
    // an unreadable path or an unmounted library is not a deletion
    if (await pathExists(realPath)) return
    if (await isEmptyFolder(BASE_DIR)) {
      log.warn('Library is empty, keeping the record of:', realPath)
      return
    }
  } catch (error) {
    log.warn('Could not check the path, keeping its record:', realPath, error)
    return
  }
  try {
    if (isDirectory === true) {
      await Directory.findOneAndDelete({
        'paths.local': realPath,
      })
    }
    if (isDirectory === false) {
      await File.findOneAndDelete({ 'paths.local': realPath })
    } else {
      await Promise.all([
        File.findOneAndDelete({ 'paths.local': realPath }),
        Directory.findOneAndDelete({ 'paths.local': realPath }),
      ])
    }
    const relativePath = toForwardSlash(
      path.relative(path.resolve(BASE_DIR), realPath)
    )
    await invalidatePathCaches(realPath, relativePath, isDirectory !== false)
  } catch (error) {
    log.error('Error deleting DB entry:', error)
    return
  }
}
/** Removes records that were saved before hidden files were skipped. */
async function removeHiddenEntries() {
  const hidden = { 'paths.relative': /(^|[\\/])\./ }
  const [files, directories] = await Promise.all([
    File.deleteMany(hidden),
    Directory.deleteMany(hidden),
  ])
  const removed = files.deletedCount + directories.deletedCount
  if (removed === 0) return
  // cached searches and lookups can still hold them
  await cache.purge()
  log.info(`Removed ${removed} record(s) of hidden files and folders`)
}

module.exports = {
  removeHiddenEntries,
  isValidFileHash,
  isFileHashPending,
  withHashPending,
  isFileUnchanged,
  getExistingFileEntry,
  ensureFileNameIndexAllowsDuplicates,
  upsertDirectoryEntry,
  upsertFileEntry,
  upsertAccessedItem,
  deleteEntry,
}
