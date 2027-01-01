import { requestJson } from './api.js'
import { getErrorMessage } from './ui.js'

/**
 * @param {HTMLElement | null} element
 * @param {unknown} error
 * @param {string} [fallback='An error occurred']
 * @returns {void}
 */
export function showFormError(element, error, fallback = 'An error occurred') {
  if (!element) return
  element.textContent = getErrorMessage(error, fallback)
  element.hidden = false
}

/**
 * @param {HTMLElement | null} element
 * @returns {void}
 */
export function hideFormError(element) {
  if (element) element.hidden = true
}

/**
 * @param {HTMLElement | null} element
 * @param {boolean} isLoading
 * @returns {void}
 */
export function setFormLoading(element, isLoading) {
  if (element) element.hidden = !isLoading
}

/**
 * @param {string} url
 * @param {Record<string, unknown>} payload
 * @returns {Promise<unknown>}
 */
export function submitJsonForm(url, payload) {
  return requestJson(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: JSON.stringify(payload),
  })
}
