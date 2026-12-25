import prettyBytes from 'pretty-bytes'
import prettyMilliseconds from 'pretty-ms'
import { readJsonCookie } from './storage.js'

/**
 * @typedef {{minDecimalPlaces?: number, maxDecimalPlaces?: number, binary?: boolean}} FormatSizeOptions
 */

/**
 * @returns {boolean}
 */
function useDecimalByteUnits() {
  const saved = readJsonCookie(
    'settings',
    /** @type {Record<string, unknown> | null} */ (null)
  )
  return Boolean(
    saved &&
    typeof saved === 'object' &&
    'bytesBits' in saved &&
    saved.bytesBits === true
  )
}

/**
 * @param {unknown} value
 * @param {FormatSizeOptions} [options]
 * @returns {string}
 */
export function formatSize(value, options = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return ''
  }
  const {
    minDecimalPlaces = 0,
    maxDecimalPlaces = 2,
    binary = !useDecimalByteUnits(),
  } = options
  return prettyBytes(value, {
    binary,
    locale: true,
    minimumFractionDigits: minDecimalPlaces,
    maximumFractionDigits: maxDecimalPlaces,
  })
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function formatMilliseconds(value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return ''
  }
  return prettyMilliseconds(Math.round(value), {
    unitCount: 2,
    secondsDecimalDigits: 0,
  })
}

/**
 * @param {string | number | Date | null | undefined} value
 * @returns {string}
 */
export function formatDate(value) {
  if (value === null || value === undefined || value === '') return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString(Intl.DateTimeFormat().resolvedOptions().locale, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hour12: true,
  })
}
