const crypto = require('node:crypto')

const PRECONDITION_FAILED = 'It was changed since you loaded it'

/**
 * @param {object} value
 * @returns {string} strong tag that changes with the content
 */
function createEtag(value) {
  // _id never changes and is not part of every response
  const json = JSON.stringify({ ...value, _id: undefined })
  return `"${crypto.createHash('sha256').update(json).digest('base64url')}"`
}

/** @param {string} header @returns {string[]} */
function parseEtags(header) {
  return header.match(/(?:W\/)?"[^"]*"/g) ?? []
}

/** @param {import('express').Request} req */
function hasPreconditions(req) {
  return Boolean(req.get('if-match') || req.get('if-none-match'))
}

/**
 * @param {import('express').Request} req
 * @param {string} etag tag of the stored version
 * @returns {boolean}
 */
function preconditionsMet(req, etag) {
  const ifMatch = req.get('if-match')?.trim()
  const ifNoneMatch = req.get('if-none-match')?.trim()
  // If-Match only accepts strong tags, If-None-Match also accepts weak ones
  if (ifMatch && ifMatch !== '*' && !parseEtags(ifMatch).includes(etag)) {
    return false
  }
  if (!ifNoneMatch) return true
  return (
    ifNoneMatch !== '*' &&
    !parseEtags(ifNoneMatch).some((tag) => tag.replace(/^W\//, '') === etag)
  )
}

/**
 * Filter for an edit. It includes the version that was checked, so an edit made
 * in between is not overwritten.
 *
 * @param {import('express').Request} req
 * @param {import('mongoose').Model<any>} model
 * @param {string} uuid
 * @returns {Promise<{ uuid: { $eq: string }, modified?: Date } | null>} null when the preconditions fail
 */
async function getEditFilter(req, model, uuid) {
  const filter = { uuid: { $eq: uuid } }
  if (!hasPreconditions(req)) return filter
  const current = await model.findOne(filter).lean()
  if (!current) return filter
  if (!preconditionsMet(req, createEtag(current))) return null
  return { ...filter, modified: current.modified }
}

/**
 * Weak tags can't prove that the bytes are the same, so a range request with one
 * has to get the whole file (RFC 9110, 13.1.5). The send package accepts them.
 *
 * @type {import('express').RequestHandler}
 */
function ignoreWeakIfRange(req, res, next) {
  if (req.get('if-range')?.includes('W/"')) delete req.headers.range
  return next()
}

module.exports = {
  PRECONDITION_FAILED,
  createEtag,
  hasPreconditions,
  preconditionsMet,
  getEditFilter,
  ignoreWeakIfRange,
}
