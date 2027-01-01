const sharp = require('sharp')
const fs = require('fs').promises
const log = require('../logHandler')
const { MAX_BUFFER_SIZE } = /** @type {any} */ (require('../../config'))
const { buildExifPayload } = require('./exif')

/** @param {string} imagePath */
async function getSafeMtime(imagePath) {
  const stat = await fs.stat(imagePath)
  if (Number.isFinite(MAX_BUFFER_SIZE) && stat.size > MAX_BUFFER_SIZE) {
    log.debug(
      'Cannot process image:',
      imagePath,
      'file size exceeds the maximum allowed buffer size'
    )
    return null
  }
  return stat.mtime
}

/** @param {string} imagePath */
async function getImageMeta(imagePath) {
  try {
    return await sharp(imagePath).metadata()
  } catch (error) {
    log.error('Failed to read image metadata for:', imagePath, error)
    return null
  }
}

/**
 * Sets the quality without changing the format of the image. Sharp uses its own
 * default for each format when no quality is given.
 *
 * @param {import('sharp').Sharp} image
 * @param {number} [quality]
 */
function applyQuality(image, quality) {
  if (quality === undefined) return image
  const options = { quality, force: false }
  return image.jpeg(options).png(options).webp(options).avif(options)
}

/** @param {string} imagePath @param {number} [quality] */
async function applyMetadata(imagePath, quality) {
  if (!imagePath) {
    log.debug(
      'Cannot apply image metadata:',
      imagePath,
      'no image path was provided'
    )
    return null
  }
  let mtime
  try {
    mtime = await getSafeMtime(imagePath)
    if (!mtime) {
      log.debug(
        'Cannot apply image metadata to:',
        imagePath,
        'file is too large'
      )
      return null
    }
  } catch (error) {
    log.error('Failed to read file stats for:', imagePath, error)
    return null
  }
  try {
    const exif = await buildExifPayload(mtime)
    const transformer = sharp(imagePath).withMetadata({
      exif,
    })
    return applyQuality(transformer, quality)
  } catch (error) {
    log.error('Failed to apply image metadata to:', imagePath, error)
    return null
  }
}

module.exports = {
  getSafeMtime,
  getImageMeta,
  applyQuality,
  applyMetadata,
}
