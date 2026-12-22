import { normalizeIdentifier, toDisplayText } from './strings.js'
import { getAppUrl } from './url.js'

/**
 * @typedef {Record<string, unknown>} JsonRecord
 */

export class ApiError extends Error {
  /**
   * @param {string} message
   * @param {number} status
   * @param {unknown} [payload=null]
   */
  constructor(message, status, payload = null) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
  }
}

/**
 * @param {unknown} value
 * @returns {value is JsonRecord}
 */
function isRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

/** @type {Promise<JsonRecord> | null} */
let iconsRequest = null

/**
 * @param {unknown} payload
 * @param {number} status
 * @returns {string}
 */
function getResponseErrorMessage(payload, status) {
  if (isRecord(payload)) {
    const message = toDisplayText(
      payload.detail || payload.message || payload.error
    )
    if (message) return message
  }
  if (typeof payload === 'string' && payload.trim()) return payload.trim()
  return `Request failed (HTTP ${status})`
}

/**
 * @param {Response} response
 * @returns {Promise<unknown>}
 */
export async function parseResponseBody(response) {
  if (
    response.status === 204 ||
    response.headers.get('content-length') === '0'
  ) {
    return null
  }
  const text = await response.text()
  if (!text.trim()) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

/**
 * @param {RequestInfo | URL} input
 * @param {RequestInit} [init]
 * @returns {Promise<unknown>}
 * @throws {ApiError}
 */
export async function requestJson(input, init = {}) {
  const response = await fetch(input, init)
  const payload = await parseResponseBody(response)
  if (!response.ok) {
    throw new ApiError(
      getResponseErrorMessage(payload, response.status),
      response.status,
      payload
    )
  }
  return payload
}

/**
 * @returns {Promise<string>}
 */
export async function getName() {
  try {
    const payload = await requestJson(getAppUrl('/api'), {
      credentials: 'same-origin',
    })
    return isRecord(payload) ? toDisplayText(payload.name) : ''
  } catch {
    return ''
  }
}

/**
 * @returns {Promise<JsonRecord>}
 */
export async function getIcons() {
  if (!iconsRequest) {
    iconsRequest = requestJson(getAppUrl('/icons.json'), {
      credentials: 'same-origin',
    })
      .then((payload) => (isRecord(payload) ? payload : {}))
      .catch(() => ({}))
  }
  return iconsRequest
}

/**
 * @param {JsonRecord} icons
 * @param {string} alias
 * @returns {string}
 */
function getIconAlias(icons, alias) {
  /** @type {unknown} */
  let value = icons
  for (const part of alias.split('.')) {
    if (!isRecord(value) || !(part in value)) return ''
    value = value[part]
  }
  return typeof value === 'string' ? value : ''
}

/**
 * @param {string} text
 * @returns {Promise<string>}
 */
export async function parseEmojis(text) {
  const icons = await getIcons()
  const safeText = toDisplayText(text)
  return safeText.replace(/:([a-zA-Z0-9_.+-]+):/g, (match, key) => {
    return getIconAlias(icons, key) || match
  })
}

/**
 * @param {unknown} uuid
 * @param {'file' | 'directory'} [type='file']
 * @returns {Promise<unknown | null>}
 */
export async function getByUUID(uuid, type = 'file') {
  const normalizedUuid = normalizeIdentifier(uuid)
  if (!normalizedUuid || !['file', 'directory'].includes(type)) return null
  try {
    return await requestJson(
      getAppUrl(`/api/uuid/${encodeURIComponent(normalizedUuid)}/${type}`),
      { credentials: 'same-origin' }
    )
  } catch {
    return null
  }
}

/**
 * @returns {Promise<boolean>}
 */
export async function isAuthenticated() {
  try {
    const payload = await requestJson(getAppUrl('/api/auth/check'), {
      credentials: 'same-origin',
    })
    return Boolean(isRecord(payload) && payload.authenticated === true)
  } catch {
    return false
  }
}
