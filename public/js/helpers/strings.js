/**
 * @param {unknown} value
 * @param {string} [fallback='']
 * @returns {string}
 */
export function toDisplayText(value, fallback = '') {
  if (value === null || value === undefined) return fallback
  const text = String(value).trim()
  return text && text !== 'null' && text !== 'undefined' ? text : fallback
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function normalizeIdentifier(value) {
  return toDisplayText(value)
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  const element = document.createElement('div')
  element.textContent = toDisplayText(value)
  return element.innerHTML
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function getFileExtension(value) {
  const text = toDisplayText(value)
  const fileName = text.split(/[\\/]/).pop() || ''
  const separator = fileName.lastIndexOf('.')
  if (separator <= 0 || separator === fileName.length - 1) return ''
  return fileName.slice(separator + 1).toLowerCase()
}

/**
 * @param {unknown} value
 * @returns {string}
 */
export function escapeSelectorValue(value) {
  const text = toDisplayText(value)
  const css = globalThis.CSS
  if (css && typeof css.escape === 'function') {
    return css.escape(text)
  }
  return text.replace(/[^a-zA-Z0-9_-]/g, '\\$&')
}
