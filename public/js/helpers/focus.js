/**
 * Moves focus into a dialog and makes the rest of the page inert.
 *
 * @param {HTMLElement} dialog Direct child of the body.
 * @param {HTMLElement} [target=dialog] Element that gets the focus.
 * @returns {() => void} Undoes it and gives the focus back.
 */
export function holdFocus(dialog, target = dialog) {
  const opener = document.activeElement
  const others = [...document.body.children].filter(
    (element) =>
      element instanceof HTMLElement &&
      element !== dialog &&
      // messages still have to be announced while a dialog is open
      element.id !== 'statusMessage' &&
      !element.inert
  )
  for (const element of others)
    /** @type {HTMLElement} */ (element).inert = true
  target.focus()
  return () => {
    for (const element of others)
      /** @type {HTMLElement} */ (element).inert = false
    if (opener instanceof HTMLElement) opener.focus({ preventScroll: true })
  }
}
