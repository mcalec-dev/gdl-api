const sharp = require('sharp')
const log = require('../logHandler')
const { MAX_PIXELS, MAX_SCALE } = /** @type {any} */ (require('../../config'))
const { getSafeMtime, applyQuality } = require('./metadata')
const { buildExifPayload } = require('./exif')
const { VALID_KERNELS } = require('../file/typeGuards')

/** @import { Kernel } from '../file/types' */
/** @import { ResizeInput } from './types' */

/** @param {ResizeInput} options */
function normalizeResizeOptions(options) {
  const { width, height, scale, kernel, quality } = options
  return {
    width,
    height,
    scale,
    kernel,
    quality,
  }
}

/**
 * Throws a 400 error when the image would be scaled down to nothing.
 *
 * @param {number} width
 * @param {number} height
 * @param {number} scale
 */
function getScaledSize(width, height, scale) {
  const scaled = {
    width: Math.round(width * (scale / 100)),
    height: Math.round(height * (scale / 100)),
  }
  if (scaled.width < 1 || scaled.height < 1) {
    throw Object.assign(new Error('Scale is too small for this image'), {
      status: 400,
    })
  }
  return scaled
}

/**
 * Throws a 400 error when the result would have a side longer than MAX_PIXELS.
 *
 * @param {string} imagePath
 * @param {number} [scale]
 */
async function checkOutputSize(imagePath, scale) {
  const metadata = await sharp(imagePath).metadata()
  const { width, height } = getScaledSize(
    metadata.width,
    metadata.height,
    scale || 100
  )
  if (Number.isFinite(MAX_PIXELS) && Math.max(width, height) > MAX_PIXELS) {
    throw Object.assign(
      new Error(
        `The result would be ${width}x${height}, the limit is ${MAX_PIXELS} pixels per side`
      ),
      { status: 400 }
    )
  }
}

/** @param {Kernel | undefined} kernel @param {number | undefined} scale @param {string} imagePath */
function resolveKernel(kernel, scale, imagePath) {
  if (kernel && !VALID_KERNELS.includes(kernel)) {
    log.warn(
      'Invalid kernel:',
      kernel,
      'for image:',
      imagePath,
      ': using a scale-based default'
    )
    return typeof scale === 'number' && scale > 100 ? 'lanczos3' : 'mitchell'
  }
  return kernel
}

/** @param {string} imagePath @param {ResizeInput} input */
async function resizeImage(imagePath, input) {
  const { quality } = input
  let { width, height, scale, kernel } = normalizeResizeOptions(input)
  if (!imagePath) {
    log.warn('Cannot resize image:', imagePath, 'no image path was provided')
    return null
  }
  if (!width && !height && !scale) {
    log.warn(
      'Cannot resize image:',
      imagePath,
      'no resize parameters were provided'
    )
    return undefined
  }
  if (scale === 100) {
    log.info('Skipping resize for:', imagePath, 'scale is 100%')
    return undefined
  }
  kernel = resolveKernel(kernel, scale, imagePath)
  let mtime
  try {
    mtime = await getSafeMtime(imagePath)
    if (!mtime) {
      log.warn('Cannot resize image:', imagePath, 'file is too large')
      return null
    }
  } catch (error) {
    log.error('Failed to read file stats for:', imagePath, error)
    return null
  }
  if (
    Number.isFinite(MAX_SCALE) &&
    typeof scale === 'number' &&
    scale > MAX_SCALE
  ) {
    log.warn(
      'Cannot resize image:',
      imagePath,
      'scale exceeds the maximum allowed scale'
    )
    return null
  }
  if (
    Number.isFinite(MAX_PIXELS) &&
    typeof height === 'number' &&
    height > MAX_PIXELS
  ) {
    log.warn(
      'Cannot resize image:',
      imagePath,
      'height exceeds the maximum allowed pixel size'
    )
    return null
  }
  if (
    Number.isFinite(MAX_PIXELS) &&
    typeof width === 'number' &&
    width > MAX_PIXELS
  ) {
    log.warn(
      'Cannot resize image:',
      imagePath,
      'width exceeds the maximum allowed pixel size'
    )
    return null
  }
  /** @type {import('sharp').ResizeOptions} */
  let resizeOptions = {}
  let metadata
  try {
    metadata = await sharp(imagePath).metadata()
    if (!metadata) {
      log.debug(
        'Cannot resize image:',
        imagePath,
        'image metadata is missing or invalid'
      )
      return null
    }
  } catch (error) {
    log.error('Failed to read image metadata for:', imagePath, error)
    return null
  }
  if (scale) {
    resizeOptions = {
      ...getScaledSize(metadata.width, metadata.height, scale),
      kernel: kernel || (scale > 100 ? 'lanczos3' : 'mitchell'),
    }
  } else {
    if (width) resizeOptions.width = width
    if (height) resizeOptions.height = height
    const isUpscaling =
      (width && width > metadata.width) || (height && height > metadata.height)
    if (!kernel) {
      kernel = isUpscaling ? 'lanczos3' : 'mitchell'
    }
    resizeOptions.kernel = kernel || (isUpscaling ? 'lanczos3' : 'mitchell')
  }
  try {
    const transformer = sharp(imagePath).resize(resizeOptions).withMetadata()
    const exif = await buildExifPayload(mtime)
    transformer.withMetadata({
      exif,
    })
    return applyQuality(transformer, quality)
  } catch (error) {
    log.error('Failed to create resize transformer for:', imagePath, error)
    return null
  }
}

module.exports = {
  resizeImage,
  getScaledSize,
  checkOutputSize,
}
