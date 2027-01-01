let lockCount = 0
let originalOverflow = ''

/**
 * @returns {void}
 */
export function lockScroll() {
  if (lockCount === 0) {
    originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
  lockCount += 1
}

/**
 * @returns {void}
 */
export function unlockScroll() {
  if (lockCount === 0) return
  lockCount -= 1
  if (lockCount === 0) document.body.style.overflow = originalOverflow
}
