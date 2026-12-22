/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {unknown} value
 * @returns {boolean}
 */
function checkETag(req, res, value) {
  const tag = value instanceof Date ? value.getTime() : value
  res.set('ETag', `W/"${String(tag)}"`)
  if (req.fresh) {
    res.status(304).end()
    return true
  }
  return false
}

module.exports = { checkETag }
