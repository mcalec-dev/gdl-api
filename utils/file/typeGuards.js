const path = require('path')
const { DISALLOWED_EXTENSIONS } = /** @type {any} */ (require('../../config'))
const { isSidecarFile } = require('./sidecar')

/** @import { Kernel } from './types' */

/** @type {readonly Kernel[]} */
const VALID_KERNELS = [
  'nearest',
  'cubic',
  'linear',
  'mitchell',
  'lanczos2',
  'lanczos3',
  'mks2013',
  'mks2021',
]

/** @param {string} filePath */
function hasAllowedExtension(filePath) {
  if (!filePath) return false
  if (isSidecarFile(filePath)) return false
  const ext = path.extname(filePath).toLowerCase()
  const extNoDot = ext.startsWith('.') ? ext.slice(1) : ext
  const isDisallowed = Array.isArray(DISALLOWED_EXTENSIONS)
    ? DISALLOWED_EXTENSIONS.some((pattern) => {
        if (!pattern) return false
        const p = pattern.toString().toLowerCase().trim()
        let patternNoDot = p
        if (p.startsWith('*.')) patternNoDot = p.slice(2)
        else if (p.startsWith('.')) patternNoDot = p.slice(1)
        return extNoDot === patternNoDot
      })
    : false
  return !isDisallowed
}

/** @param {string} filename @param {string[]} extensions */
function hasAnyExtension(filename, extensions) {
  if (!filename || !Array.isArray(extensions) || extensions.length === 0) {
    return false
  }
  const normalized = filename.toLowerCase()
  return extensions.some((ext) => normalized.endsWith(ext))
}

/** @param {number} quality */
function isValidQuality(quality) {
  return Number.isInteger(quality) && quality >= 1 && quality <= 100
}

/** @param {unknown} param @returns {param is Kernel} */
function isValidKernel(param) {
  return VALID_KERNELS.some((kernel) => kernel === param)
}

/** @param {string} filename */
function isDocFile(filename) {
  // mammoth cannot read the older .doc format, those are sent as they are
  return hasAnyExtension(filename, ['.docx'])
}

/** @param {string} filename */
function isImageFile(filename) {
  return hasAnyExtension(filename, ['.jpg', '.jpeg', '.png', '.webp', '.avif'])
}

/** @param {string} filename */
function isVideoFile(filename) {
  return hasAnyExtension(filename, ['.mp4', '.mkv', '.webm', '.avi', '.mov'])
}

/** @param {string} filename */
function isAudioFile(filename) {
  return hasAnyExtension(filename, ['.mp3', '.wav', '.flac', '.aac', '.ogg'])
}

/** @param {string} filename */
function isSwfFile(filename) {
  return hasAnyExtension(filename, ['.swf'])
}

/** @param {string} filename */
function isDisallowedExtension(filename) {
  if (!filename) return false
  const ext = path.extname(filename).toLowerCase()
  return DISALLOWED_EXTENSIONS.some(
    (/** @type {string} */ disallowedExt) =>
      ext === disallowedExt.toLowerCase() ||
      ext === `.${disallowedExt.toLowerCase()}`
  )
}

module.exports = {
  VALID_KERNELS,
  hasAllowedExtension,
  hasAnyExtension,
  isDocFile,
  isImageFile,
  isVideoFile,
  isAudioFile,
  isSwfFile,
  isDisallowedExtension,
  isValidQuality,
  isValidKernel,
}
