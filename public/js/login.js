import * as utils from './index.js'
import {
  hideFormError,
  setFormLoading,
  showFormError,
  submitJsonForm,
} from './helpers/forms.js'
import { setupTurnstile } from './helpers/turnstile.js'

/**
 * Binds the login form to the shared JSON form and feedback helpers.
 *
 * @returns {Promise<void>} Resolves after form listeners are registered.
 */
async function init() {
  const loginForm = document.getElementById('loginForm')
  const errorDiv = document.getElementById('error')
  const loadingDiv = document.getElementById('loading')
  const usernameInput = document.getElementById('username')
  const passwordInput = document.getElementById('password')
  if (
    !(loginForm instanceof HTMLFormElement) ||
    !(usernameInput instanceof HTMLInputElement) ||
    !(passwordInput instanceof HTMLInputElement)
  ) {
    return
  }
  const usernameField = /** @type {HTMLInputElement} */ (usernameInput)
  const passwordField = /** @type {HTMLInputElement} */ (passwordInput)

  const turnstile = setupTurnstile(errorDiv)

  /** @param {SubmitEvent} e @returns {Promise<void>} */
  async function handleLogin(e) {
    e.preventDefault()
    const username = usernameField.value.trim()
    const password = passwordField.value
    if (!username || !password) {
      showError('Username and password are required')
      return
    }
    if (turnstile.enabled && !turnstile.getToken()) {
      showError('Complete the captcha first')
      return
    }
    setFormLoading(loadingDiv, true)
    hideFormError(errorDiv)
    try {
      await submitJsonForm(utils.getAppUrl('/api/auth/login'), {
        username,
        password,
        turnstileToken: turnstile.getToken(),
      })
      window.location.href = utils.getAppUrl('/dashboard/')
    } catch (error) {
      utils.handleError(error, 'Login failed')
      showError(error)
      // each token only works once
      turnstile.reset()
    } finally {
      setFormLoading(loadingDiv, false)
    }
  }
  /** @param {unknown} error @returns {void} */
  function showError(error) {
    showFormError(errorDiv, error, 'Login failed')
  }
  loginForm.addEventListener('submit', async (e) => {
    await handleLogin(/** @type {SubmitEvent} */ (e))
  })
}

document.addEventListener('DOMContentLoaded', init)
