/**
 * @param {unknown} value
 * @returns {Promise<boolean>}
 */
export async function copyText(value) {
  if (typeof value !== 'string' || !value || !navigator.clipboard?.writeText) {
    return false
  }
  try {
    await navigator.clipboard.writeText(value)
    return true
  } catch {
    return false
  }
}

/**
 * @param {string} url
 * @returns {Promise<boolean>}
 */
export async function copyImage(url) {
  if (
    !url ||
    !navigator.clipboard?.write ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false
  }
  try {
    const response = await fetch(url)
    if (!response.ok) return false
    const blob = await response.blob()
    if (!blob.type) return false
    await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })])
    return true
  } catch {
    return false
  }
}
