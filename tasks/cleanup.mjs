import path from 'node:path'
import File from '../models/File.js'
import Directory from '../models/Directory.js'
import upsert from '../utils/file/upsert.js'
import log from '../utils/logHandler.js'
import config from '../config.js'
import pathUtils from '../utils/pathUtils.js'

const { deleteEntry } = upsert
const { BASE_DIR, CLEANUP_MAX_PERCENT } = config
const { pathExists, isEmptyFolder } = pathUtils

export default async function cleanupMissingFiles() {
  if (typeof BASE_DIR !== 'string' || !BASE_DIR) {
    throw new Error('BASE_DIR must be configured')
  }
  if (!(await pathExists(BASE_DIR))) {
    throw new Error(`BASE_DIR does not exist: ${BASE_DIR}`)
  }
  if (await isEmptyFolder(BASE_DIR)) {
    throw new Error(`BASE_DIR is empty, is the drive mounted? ${BASE_DIR}`)
  }
  let total = 0
  /** @type {{ localPath: string, isDirectory: boolean }[]} */
  const missing = []
  /** @type {[any, boolean][]} */
  const kinds = [
    [File, false],
    [Directory, true],
  ]
  for (const [Model, isDirectory] of kinds) {
    const cursor = Model.find({}, { paths: 1 }).lean().cursor()
    for await (const record of cursor) {
      const localPath = record.paths?.local
      if (typeof localPath !== 'string' || !localPath) continue
      total += 1
      try {
        if (await pathExists(localPath)) continue
        const relativePath = record.paths?.relative
        if (typeof relativePath === 'string' && relativePath) {
          const canonicalPath = path.resolve(BASE_DIR, relativePath)
          const relativeToBase = path.relative(
            path.resolve(BASE_DIR),
            canonicalPath
          )
          if (
            relativeToBase !== '..' &&
            !relativeToBase.startsWith(`..${path.sep}`) &&
            !(await pathExists(canonicalPath))
          ) {
            missing.push({ localPath, isDirectory })
          }
        }
      } catch (/** @type {any} */ error) {
        log.warn(`Could not check file path: ${localPath}`, error)
      }
    }
  }
  // new records get new uuids, so pools lose whatever is removed here
  if (missing.length * 100 > total * CLEANUP_MAX_PERCENT) {
    throw new Error(
      `${missing.length} of ${total} files and folders are missing, more than CLEANUP_MAX_PERCENT (${CLEANUP_MAX_PERCENT}) allows, so nothing was removed`
    )
  }
  for (const { localPath, isDirectory } of missing) {
    await deleteEntry(localPath, isDirectory)
  }
  log.info(`File cleanup completed (${missing.length} stale record(s) removed)`)
}
