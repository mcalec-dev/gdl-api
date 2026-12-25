const path = require('path')
const fs = require('fs').promises
const crypto = require('crypto')
const log = require('../logHandler')
const mimeTypes = require('mime-types')
const { HASH_ALGORITHM } = /** @type {any} */ (require('../../config'))

/** @type {((buffer: Uint8Array) => Promise<{mime: string, ext: string} | undefined>) | null} */
let fileTypeFromBufferResolver = null

/** @type {Record<string, string>} */
const REGISTERED_TYPES = {
  'application/mp4': 'video/mp4',
  'audio/x-m4a': 'audio/mp4',
  'audio/x-matroska': 'audio/matroska',
  'text/yaml': 'application/yaml',
}

/** @param {string | null | undefined} type @param {string} [name] */
function normalizeMimeType(type, name = '') {
  if (!type) return null
  const mime = REGISTERED_TYPES[type] ?? type
  // audio files can start with the same bytes as video, the extension decides
  const ext = path.extname(name).toLowerCase()
  if (ext === '.m4a' && mime === 'video/mp4') return 'audio/mp4'
  if (ext === '.mka' && mime === 'video/matroska') return 'audio/matroska'
  return mime
}

/**
 * @param {string} name
 * @returns {string | null}
 */
function getMimeType(name) {
  if (!name) return null
  const mime = mimeTypes.lookup(name.toLowerCase())
  return normalizeMimeType(typeof mime === 'string' ? mime : null)
}

/** @param {string} file */
async function getFileMime(file) {
  if (!file) return null
  const ext = path.extname(file).toLowerCase()
  const fallbackType = require('mime-types').lookup(ext)
  let fileTypeFn = fileTypeFromBufferResolver
  if (!fileTypeFn) {
    try {
      const fileTypeModule = await import('file-type')
      fileTypeFromBufferResolver = fileTypeModule.fileTypeFromBuffer
      fileTypeFn = fileTypeFromBufferResolver
    } catch {
      log.warn(
        'Unable to load file-type module, falling back to extension mime'
      )
      fileTypeFn = null
    }
  }
  if (fileTypeFn) {
    let header = null
    let handle
    try {
      handle = await fs.open(file, 'r')
      const buffer = Buffer.allocUnsafe(4100)
      const { bytesRead } = await handle.read(buffer, 0, 4100, 0)
      header = bytesRead > 0 ? buffer.subarray(0, bytesRead) : null
    } catch {
      header = null
    } finally {
      if (handle) {
        await handle.close()
      }
    }
    if (header) {
      try {
        const detectedType = await fileTypeFn(header)
        // an xml header only says "xml", the extension knows it is an svg
        const isNamedXml =
          detectedType?.mime === 'application/xml' &&
          typeof fallbackType === 'string' &&
          fallbackType.endsWith('+xml')
        if (detectedType?.mime && !isNamedXml) {
          return normalizeMimeType(detectedType.mime, file)
        }
      } catch (/** @type {any} */ error) {
        log.warn('Magic number mime detection failed, using fallback:', {
          path: file,
          error: error.message,
        })
      }
    }
  }
  if (fallbackType === false || !fallbackType) return null
  return normalizeMimeType(fallbackType, file)
}

/** @param {string} filePath */
async function calculateFileHash(filePath) {
  if (!filePath || !HASH_ALGORITHM) return null
  try {
    const fileStream = require('fs').createReadStream(filePath)
    const hash = crypto.createHash(HASH_ALGORITHM)
    for await (const chunk of fileStream) {
      hash.update(chunk)
    }
    return hash.digest('hex')
  } catch (/** @type {any} */ error) {
    log.error('Error calculating file hash:', {
      path: filePath,
      error: error.message,
    })
    return null
  }
}

module.exports = {
  normalizeMimeType,
  getMimeType,
  getFileMime,
  calculateFileHash,
}
