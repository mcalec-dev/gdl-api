const path = require('path')
const fs = require('fs').promises
const log = require('../logHandler')
const { DISALLOWED_DIRS, DISALLOWED_FILES, BASE_DIR, BASE_PATH, MAX_DEPTH } =
  /** @type {any} */ (require('../../config'))
const { buildPaths, deriveCollectionAuthor } = require('../pathUtils')
const { getImageMeta } = require('../image/metadata.js')
const { isSidecarFile, readSidecarFile } = require('./sidecar')
const {
  hasAllowedExtension,
  isImageFile,
  isDisallowedExtension,
} = require('./typeGuards')
const { getStoredSize, getStoredItemSize, isExcluded } = require('./listing')
const {
  getFileMime,
  normalizeMimeType,
  calculateFileHash,
} = require('./mimeAndHash')
const {
  ensureFileNameIndexAllowsDuplicates,
  upsertDirectoryEntry,
  upsertFileEntry,
  removeHiddenEntries,
  getExistingFileEntry,
  isFileUnchanged,
  isValidFileHash,
  isFileHashPending,
  withHashPending,
} = require('./upsert')

/**
 * @param {string} dirPath
 * @param {string} [relativePath]
 * @param {number} [depth]
 * @param {{ forceRescan?: boolean, forceRehash?: boolean }} [options]
 */
async function scanAndSyncDirectory(
  dirPath,
  relativePath = '',
  depth = 0,
  options = {}
) {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true })
    const dirStats = { created: 0, updated: 0 }
    const fileStats = { created: 0, updated: 0 }
    const skipStats = { excluded: 0, disallowed: 0 }
    for (const entry of entries) {
      const entryPath = path.join(dirPath, entry.name)
      const entryRelativePath = relativePath
        ? `${relativePath}/${entry.name}`
        : entry.name
      if (
        (await isExcluded(entry.name)) ||
        (await isExcluded(entryRelativePath)) ||
        (entry.isFile() && isSidecarFile(entry.name)) ||
        DISALLOWED_DIRS.includes(entry.name) ||
        (entry.isFile() &&
          (DISALLOWED_FILES.includes(entry.name) ||
            isDisallowedExtension(entry.name)))
      ) {
        skipStats.excluded++
        continue
      }
      if (entry.isDirectory() && depth >= MAX_DEPTH) {
        continue
      }
      let mtime = new Date()
      let ctime = new Date()
      let stats
      try {
        stats = await fs.stat(entryPath)
        mtime = stats.mtime
        ctime = stats.birthtime
      } catch (statError) {
        log.error(`Error getting stats for ${entryPath}:`, statError)
        continue
      }
      const paths = buildPaths(BASE_DIR, entryRelativePath, BASE_PATH)
      if (entry.isDirectory()) {
        const { collection, author } = deriveCollectionAuthor(entryRelativePath)
        const upsertResult = await upsertDirectoryEntry({
          name: entry.name,
          paths,
          size: getStoredSize(stats, true),
          collection,
          author,
          tags: [],
          created: ctime,
          modified: mtime,
        })
        if (upsertResult.isNew) dirStats.created++
        else if (upsertResult.updated) dirStats.updated++
        const nestedStats = await scanAndSyncDirectory(
          entryPath,
          entryRelativePath,
          depth + 1,
          options
        )
        dirStats.created += nestedStats.created
        dirStats.updated += nestedStats.updated
        fileStats.created += nestedStats.files.created
        fileStats.updated += nestedStats.files.updated
        skipStats.excluded += nestedStats.skipped.excluded
        skipStats.disallowed += nestedStats.skipped.disallowed
      }
      if (entry.isFile()) {
        if (!hasAllowedExtension(entryPath)) {
          skipStats.disallowed++
          continue
        }
        if (!paths?.relative) continue
        const existing = await getExistingFileEntry(paths.relative)
        const unchanged = Boolean(existing && isFileUnchanged(existing, stats))
        const imageFile = isImageFile(entryPath)
        const hasMetaObject =
          existing?.meta &&
          typeof existing.meta === 'object' &&
          !Array.isArray(existing.meta)
        const hasImageMetadata =
          hasMetaObject &&
          Object.keys(existing.meta).some((key) => key !== '__gdlHashPending')
        const needsMime =
          !existing ||
          !unchanged ||
          options.forceRescan ||
          !existing.mime ||
          // saved before this type was corrected
          normalizeMimeType(existing.mime, entry.name) !== existing.mime
        const needsMetadata =
          !existing ||
          !unchanged ||
          options.forceRescan ||
          !hasMetaObject ||
          (imageFile && !hasImageMetadata)
        if (
          unchanged &&
          isValidFileHash(existing?.hash) &&
          !isFileHashPending(existing) &&
          !needsMime &&
          !needsMetadata &&
          !options.forceRescan &&
          !options.forceRehash
        )
          continue
        let metadata = /** @type {any} */ ({})
        if (existing && unchanged && !options.forceRescan) {
          metadata = existing.meta || {}
        }
        if (needsMetadata && imageFile) {
          metadata = await getImageMeta(entryPath)
        }
        let hash =
          existing &&
          unchanged &&
          !options.forceRehash &&
          !isFileHashPending(existing) &&
          isValidFileHash(existing.hash)
            ? existing.hash
            : null
        const needsHash =
          !existing ||
          !unchanged ||
          !isValidFileHash(existing?.hash) ||
          isFileHashPending(existing) ||
          options.forceRehash === true
        if (needsHash) {
          try {
            hash = await calculateFileHash(entryPath)
          } catch (/** @type {any} */ error) {
            log.error('Error calculating file hash in scanAndSyncDirectory:', {
              path: entryRelativePath,
              error: error.message,
            })
          }
        }
        const hashVerified = isValidFileHash(hash)
        metadata = withHashPending(metadata, needsHash && !hashVerified)
        const { collection, author } = deriveCollectionAuthor(entryRelativePath)
        const mime = needsMime ? await getFileMime(entryPath) : existing.mime
        const sidecar = await readSidecarFile(entryPath)
        const upsertResult = await upsertFileEntry(
          {
            name: entry.name,
            paths,
            author,
            collection,
            size:
              existing && !hashVerified
                ? existing.size
                : getStoredSize(stats, false),
            type: 'file',
            created: ctime,
            modified: existing && !hashVerified ? existing.modified : mtime,
            mime,
            meta: metadata,
            hash,
            sidecar,
          },
          true,
          {
            existing,
            skipHash: true,
            replaceHash: needsHash && hashVerified,
          }
        )
        if (upsertResult?.isNew) fileStats.created++
        else if (upsertResult?.updated) fileStats.updated++
      }
    }
    return { ...dirStats, files: fileStats, skipped: skipStats }
  } catch (error) {
    log.error(`Error scanning directory ${dirPath}:`, error)
    throw error
  }
}

/** @param {{ forceRescan?: boolean, forceRehash?: boolean }} [options] */
async function syncAllFilesToDatabase(options = {}) {
  try {
    log.debug('Syncing database...')
    const stats = await fs.stat(BASE_DIR)
    if (!stats.isDirectory()) {
      throw new Error(`${BASE_DIR} is not a directory`)
    }
    await removeHiddenEntries()
    const dirStats = await scanAndSyncDirectory(BASE_DIR, '', 0, options)
    log.info(`Created ${dirStats.files.created} file entries`)
    log.info(`Updated ${dirStats.files.updated} file entries`)
    log.info(`Created ${dirStats.created} directory entries`)
    log.info(`Updated ${dirStats.updated} directory entries`)
    log.info(`Skipped ${dirStats.skipped.excluded} excluded items`)
    log.info(
      `Skipped ${dirStats.skipped.disallowed} files with disallowed extensions`
    )
    return {
      success: true,
      message: 'All files and directories synced to database',
      stats: dirStats,
    }
  } catch (/** @type {any} */ error) {
    log.error('Error during database sync:', error)
    return {
      success: false,
      message: `Database sync failed: ${error.message}`,
    }
  }
}

/** @param {{ forceRescan?: boolean, forceRehash?: boolean }} [options] */
async function initializeDatabaseSync(options = {}) {
  try {
    log.debug('Initializing database sync...')
    await ensureFileNameIndexAllowsDuplicates()
    await syncAllFilesToDatabase(options)
  } catch (error) {
    log.error('Failed to initialize database sync:', error)
  }
}

/**
 * @param {any[]} items
 * @param {string} [parentPath]
 */
async function createDbEntriesForContents(items, parentPath = '') {
  try {
    const dirStats = { created: 0, updated: 0 }
    for (const item of items) {
      const relPath = parentPath ? `${parentPath}/${item.name}` : item.name
      const paths = buildPaths(BASE_DIR, relPath, BASE_PATH)
      const localPath = paths?.local ?? ''
      if (item.type === 'directory') {
        const { collection, author } = deriveCollectionAuthor(relPath)
        const upsertResult = await upsertDirectoryEntry({
          name: item.name,
          paths,
          size: getStoredItemSize(item, true),
          collection: item.collection || collection,
          author: item.author || author,
          tags: item.tags || [],
          created: item.created || null,
          modified: item.modified || null,
        })
        if (upsertResult.isNew) dirStats.created++
        else if (upsertResult.updated) dirStats.updated++
        if (item.contents) {
          const nestedStats = await createDbEntriesForContents(
            item.contents,
            relPath
          )
          dirStats.created += nestedStats.created
          dirStats.updated += nestedStats.updated
        }
      }
      if (item.type === 'file') {
        if (isSidecarFile(item.name)) {
          continue
        }
        if (!paths?.relative) continue
        const existing = await getExistingFileEntry(paths.relative)
        let stats = null
        try {
          stats = await fs.stat(localPath)
        } catch {
          stats = null
        }
        const unchanged = Boolean(
          existing && stats && isFileUnchanged(existing, stats)
        )
        const imageFile = isImageFile(localPath)
        const hasMetaObject =
          existing?.meta &&
          typeof existing.meta === 'object' &&
          !Array.isArray(existing.meta)
        const hasImageMetadata =
          hasMetaObject &&
          Object.keys(existing.meta).some((key) => key !== '__gdlHashPending')
        const needsMetadata =
          !existing ||
          !unchanged ||
          !hasMetaObject ||
          (imageFile && !hasImageMetadata)
        const metadata = existing && unchanged ? existing.meta || {} : {}
        const refreshedMetadata =
          needsMetadata && imageFile ? await getImageMeta(localPath) : metadata
        let hash =
          unchanged &&
          !isFileHashPending(existing) &&
          isValidFileHash(existing?.hash)
            ? existing?.hash
            : null
        const needsHash =
          !existing ||
          !unchanged ||
          !isValidFileHash(existing?.hash) ||
          isFileHashPending(existing)
        if (needsHash && stats) hash = await calculateFileHash(localPath)
        const hashVerified = isValidFileHash(hash)
        const fileMetadata = withHashPending(
          refreshedMetadata,
          needsHash && !hashVerified
        )
        await upsertFileEntry(
          {
            name: item.name,
            paths,
            mime:
              item.mime ||
              (unchanged && existing?.mime
                ? existing.mime
                : await getFileMime(localPath)),
            size:
              existing && !hashVerified
                ? existing.size
                : getStoredItemSize(item, false),
            type: item.type || null,
            collection: item.collection || null,
            author: item.author || null,
            created: item.created || null,
            modified:
              existing && !hashVerified
                ? existing.modified
                : item.modified || null,
            hash,
            meta: fileMetadata,
            sidecar: await readSidecarFile(localPath),
          },
          false,
          {
            existing,
            skipHash: true,
            replaceHash: needsHash && hashVerified,
          }
        )
      }
    }
    return dirStats
  } catch (error) {
    log.error('Error creating DB entries for contents:', error)
    return { created: 0, updated: 0 }
  }
}

module.exports = {
  scanAndSyncDirectory,
  syncAllFilesToDatabase,
  initializeDatabaseSync,
  createDbEntriesForContents,
}
