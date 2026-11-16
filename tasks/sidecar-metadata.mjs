import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import File from '../models/File.js'
import sidecar from '../utils/file/sidecar.js'
import metadataCache from '../utils/file/metadataCache.js'
import paginationCache from '../utils/file/paginationCache.js'
import log from '../utils/logHandler.js'

const { readSidecarFile } = sidecar
const { invalidateFileMetadataCache } = metadataCache
const { invalidatePaginationCache } = paginationCache

export default async function updateSidecarMetadata() {
  const cursor = File.find({}, { paths: 1, sidecar: 1 }).lean().cursor()
  let updated = 0
  for await (const file of cursor) {
    const localPath = file.paths?.local
    const relativePath = file.paths?.relative
    if (
      typeof localPath !== 'string' ||
      !localPath ||
      typeof relativePath !== 'string' ||
      !relativePath
    )
      continue
    const metadata = await readSidecarFile(localPath)
    if (!metadata) continue
    if (isDeepStrictEqual(file.sidecar || null, metadata)) continue
    await File.updateOne({ _id: file._id }, { $set: { sidecar: metadata } })
    await Promise.all([
      invalidateFileMetadataCache(relativePath),
      invalidatePaginationCache(path.dirname(localPath)),
    ])
    updated += 1
  }
  log.info(`Sidecar metadata update completed (${updated} updated)`)
}
