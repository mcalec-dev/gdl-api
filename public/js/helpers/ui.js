/**
 * Produces a safe display message for an unknown error value.
 *
 * @param {unknown} error Error-like value.
 * @param {string} [fallback='An error occurred'] Message used when no detail is available.
 * @returns {string} Display-safe error message.
 */
export function getErrorMessage(error, fallback = 'An error occurred') {
  if (typeof error === 'string' && error.trim()) return error.trim()
  if (error instanceof Error && error.message) return error.message
  if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof error.message === 'string' &&
    error.message.trim()
  ) {
    return error.message.trim()
  }
  return fallback
}

/**
 * @param {unknown} error
 * @param {string} [context='Frontend error']
 * @returns {string}
 */
export function handleError(error, context = 'Frontend error') {
  console.error(context, error)
  return getErrorMessage(error)
}

/**
 * @param {HTMLElement | null | undefined} element
 * @param {boolean} hidden
 * @returns {void}
 */
export function setHidden(element, hidden) {
  if (element) element.hidden = hidden
}

/**
 * @param {string} message
 * @param {boolean} [isError=false]
 * @returns {void}
 */
export function statusMessage(message, isError = false) {
  const element = document.getElementById('statusMessage')
  if (!element) return
  element.textContent = message
  element.hidden = false
  element.style.display = 'block'
  element.style.color = isError ? 'red' : 'black'
}

/**
 * @template {keyof HTMLElementTagNameMap} K
 * @param {K} tag
 * @param {string} [className='']
 * @param {string} [text='']
 * @returns {HTMLElementTagNameMap[K]}
 */
export function createElement(tag, className = '', text = '') {
  const element = document.createElement(tag)
  element.className = className
  element.textContent = text
  return element
}
