import { isDeepStrictEqual } from 'node:util'
import File from '../models/File.js'
import sidecar from '../utils/file/sidecar.js'
import cacheInvalidation from '../utils/file/cacheInvalidation.js'
import searchText from '../utils/search/searchText.js'
import log from '../utils/logHandler.js'

const { readSidecarFile } = sidecar
const { invalidatePathCaches } = cacheInvalidation
const { buildSearchText } = searchText

export default async function updateSidecarMetadata() {
  const cursor = File.find({}).lean().cursor()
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
    await File.updateOne(
      { _id: file._id },
      {
        $set: {
          sidecar: metadata,
          searchText: buildSearchText({ ...file, sidecar: metadata }),
        },
      }
    )
    await invalidatePathCaches(localPath, relativePath)
    updated += 1
  }
  log.info(`Sidecar metadata update completed (${updated} updated)`)
}
