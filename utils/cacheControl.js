const POLICIES = {
  noStore: 'no-store',
  publicStatic: 'public, max-age=3600',
  publicShort: 'public, max-age=120',
  privateShort: 'private, max-age=30, must-revalidate',
  privateVeryShort: 'private, max-age=10, must-revalidate',
  privateMedium: 'private, max-age=300, must-revalidate',
  privateRevalidate: 'private, no-cache',
}

/** @typedef {keyof typeof POLICIES} CachePolicy */

/**
 * @param {CachePolicy} policyName
 * @returns {string}
 */
function getPolicy(policyName) {
  const value = POLICIES[policyName]
  if (!value) throw new Error(`Unknown cache policy: ${policyName}`)
  return value
}

/**
 * @param {import('express').Response} res
 * @param {CachePolicy} policyName
 */
function setCachePolicy(res, policyName) {
  const policy = getPolicy(policyName)
  // a shared cache must not store a response that can carry a session cookie
  res.set(
    'Cache-Control',
    res.req.session ? policy.replace('public', 'private') : policy
  )
  if (policyName !== 'noStore') res.vary('Cookie')
}

/**
 * @param {CachePolicy} policyName
 * @returns {import('express').RequestHandler}
 */
function cacheControl(policyName) {
  getPolicy(policyName)
  return (req, res, next) => {
    setCachePolicy(res, policyName)
    next()
  }
}

module.exports = { cacheControl, setCachePolicy, POLICIES }
