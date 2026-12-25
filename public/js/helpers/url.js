/**
 * @typedef {Window & {
 *   BASE_PATH?: string,
 *   appUrl?: (path: string) => string,
 * }} AppWindow
 */

/**
 * @returns {string}
 */
export function getBasePath() {
  const appWindow = /** @type {AppWindow} */ (window)
  let basePath = appWindow.BASE_PATH || ''
  while (basePath.endsWith('/')) basePath = basePath.slice(0, -1)
  return basePath
}

/**
 * @param {string} path
 * @returns {string}
 */
export function getAppUrl(path) {
  const appWindow = /** @type {AppWindow} */ (window)
  if (typeof appWindow.appUrl === 'function') return appWindow.appUrl(path)
  const basePath = getBasePath()
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  if (
    !basePath ||
    normalizedPath === basePath ||
    normalizedPath.startsWith(`${basePath}/`)
  ) {
    return normalizedPath
  }
  return `${basePath}${normalizedPath}`
}

/**
 * @param {string} path
 * @returns {string}
 */
export function getAbsoluteAppUrl(path) {
  return new URL(getAppUrl(path), window.location.origin).toString()
}

/**
 * @param {string | URL} url
 * @param {Record<string, unknown>} [params]
 * @returns {string | null}
 */
export function constructURL(url, params = {}) {
  if (!url) return null
  try {
    const target = new URL(String(url), window.location.origin)
    for (const [key, value] of Object.entries(params)) {
      if (!key) continue
      if (Array.isArray(value)) {
        const joined = value
          .filter((item) => item !== null && item !== undefined)
          .map((item) => String(item).trim())
          .filter(Boolean)
          .join(',')
        if (joined) target.searchParams.set(key, joined)
        else target.searchParams.delete(key)
      } else if (value === null || value === undefined || value === '') {
        target.searchParams.delete(key)
      } else {
        target.searchParams.set(key, String(value))
      }
    }
    return target.toString()
  } catch {
    return null
  }
}
