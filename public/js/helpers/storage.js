/**
 * @typedef {{days?: number, path?: string, sameSite?: 'Lax' | 'Strict' | 'None'}} CookieOptions
 */

/**
 * @param {string} name
 * @returns {string | null}
 */
export function getCookie(name) {
  if (!name || typeof document === 'undefined') return null
  const prefix = `${encodeURIComponent(name)}=`
  const match = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix))
  if (!match) return null
  try {
    return decodeURIComponent(match.slice(prefix.length))
  } catch {
    return null
  }
}

/**
 * @param {string} name
 * @param {string} value
 * @param {CookieOptions} [options]
 * @returns {boolean}
 */
export function setCookie(name, value, options = {}) {
  if (!name || typeof document === 'undefined') return false
  const { days = 365, path = '/', sameSite = 'Lax' } = options
  const expires = new Date(Date.now() + days * 24 * 60 * 60 * 1000)
  document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(
    value
  )};expires=${expires.toUTCString()};path=${path};SameSite=${sameSite}`
  return true
}

/**
 * @template T
 * @param {string} name
 * @param {T} fallback
 * @returns {T}
 */
export function readJsonCookie(name, fallback) {
  const value = getCookie(name)
  if (!value) return fallback
  try {
    return /** @type {T} */ (JSON.parse(value))
  } catch {
    return fallback
  }
}

/**
 * @param {string} name
 * @param {unknown} value
 * @param {CookieOptions} [options]
 * @returns {boolean}
 */
export function writeJsonCookie(name, value, options = {}) {
  try {
    return setCookie(name, JSON.stringify(value), options)
  } catch {
    return false
  }
}

/**
 * @template T
 * @param {string} key
 * @param {T} fallback
 * @returns {T}
 */
export function readLocalJson(key, fallback) {
  try {
    const value = localStorage.getItem(key)
    return value ? /** @type {T} */ (JSON.parse(value)) : fallback
  } catch {
    return fallback
  }
}

/**
 * @param {string} key
 * @param {unknown} value
 * @returns {boolean}
 */
export function writeLocalJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
