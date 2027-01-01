// swagger ui redraws its controls and leaves these without a usable name
function nameControls() {
  /** @type {Array<[string, string]>} */
  const names = [
    ['#servers', 'Server'],
    ['.close-modal', 'Close'],
    ['.auth.authorize', 'Authorize'],
  ]
  for (const [selector, name] of names)
    document.querySelector(selector)?.setAttribute('aria-label', name)
  for (const select of document.querySelectorAll('.parameters select')) {
    const row = select.closest('tr')
    select.setAttribute('aria-label', row?.dataset.paramName || 'Value')
  }
}

new MutationObserver(nameControls).observe(document, {
  childList: true,
  subtree: true,
})
