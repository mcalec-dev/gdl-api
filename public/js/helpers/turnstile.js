import { hideFormError, showFormError } from './forms.js'

const SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

/**
 * Renders the captcha and only enables the login buttons while there is a token.
 *
 * @param {HTMLElement | null} errorDiv
 * @returns {{ enabled: boolean, getToken: () => string | undefined, reset: () => void }}
 */
export function setupTurnstile(errorDiv) {
  const container = document.getElementById('turnstile')
  if (!container) {
    return { enabled: false, getToken: () => undefined, reset: () => {} }
  }
  const submitButton = document.getElementById('submit-btn')
  /** @type {NodeListOf<HTMLButtonElement>} */
  const providerButtons = document.querySelectorAll('.provider-form button')
  /** @type {NodeListOf<HTMLInputElement>} */
  const providerTokens = document.querySelectorAll(
    '.provider-form [name="turnstileToken"]'
  )
  let token = ''
  let widgetId = ''
  let hasError = false

  /** @returns {any} */
  const getApi = () => /** @type {any} */ (window).turnstile

  /** @param {string} value */
  function setToken(value) {
    token = value
    container?.toggleAttribute('hidden', Boolean(token))
    submitButton?.toggleAttribute('hidden', !token)
    for (const button of providerButtons) button.disabled = !token
    for (const input of providerTokens) input.value = token
    if (token && hasError) {
      hideFormError(errorDiv)
      hasError = false
    }
  }

  /** @param {unknown} [code] */
  function handleError(code) {
    console.error('Turnstile error:', code)
    setToken('')
    hasError = true
    showFormError(
      errorDiv,
      'Unable to load the captcha. Check your connection or ad blocker and reload the page.'
    )
    return true
  }

  function reset() {
    setToken('')
    if (widgetId) getApi().reset(widgetId)
  }

  const clearToken = () => setToken('')
  const script = document.createElement('script')
  script.src = SCRIPT_URL
  script.addEventListener('error', () => handleError('script blocked'))
  script.addEventListener('load', () => {
    widgetId = getApi().render(container, {
      sitekey: container.dataset.sitekey,
      size: 'flexible',
      'response-field': false,
      callback: setToken,
      'expired-callback': clearToken,
      'timeout-callback': clearToken,
      'error-callback': handleError,
    })
  })
  document.head.append(script)
  // the back button can restore the page with a token that was already used
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) reset()
  })
  return { enabled: true, getToken: () => token, reset }
}
