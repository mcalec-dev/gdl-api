const sendResponse = require('./resUtils')

/**
 * Answers 405 for the methods a path doesn't have. Call it after every route is
 * added, the real routes come first and win.
 *
 * @param {import('express').Router} router
 * @returns {void}
 */
function addMethodNotAllowed(router) {
  /** @type {Map<string, { path: string, methods: Set<string> }>} */
  const paths = new Map()
  for (const { route, handle } of router.stack) {
    if (route) {
      const key = String(route.path)
      const entry = paths.get(key) ?? { path: route.path, methods: new Set() }
      for (const { method } of route.stack) {
        entry.methods.add(method.toUpperCase())
        // express answers HEAD with the GET route
        if (method === 'get') entry.methods.add('HEAD')
      }
      paths.set(key, entry)
    } else if ('stack' in handle) {
      addMethodNotAllowed(/** @type {import('express').Router} */ (handle))
    }
  }
  for (const { path, methods } of paths.values()) {
    router.all(path, (req, res, next) => {
      // express answers OPTIONS itself
      if (req.method === 'OPTIONS') return next()
      res.set('Allow', [...methods].join(', '))
      return sendResponse.error(res, 405, `${req.method} is not allowed here`)
    })
  }
}

module.exports = { addMethodNotAllowed }
