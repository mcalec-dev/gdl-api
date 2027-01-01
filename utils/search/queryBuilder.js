/** @param {string} str */
function escapeRegexString(str) {
  if (typeof str !== 'string') return ''
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** @param {string} q @param {string} type */
function buildQueries(q, type) {
  const escapedQuery = escapeRegexString(q)
  const match = { $regex: escapedQuery, $options: 'i' }
  // uuids and hashes hold nothing else, so other queries can skip both
  const canBeId = /^[0-9a-f-]+$/i.test(q)
  const fileQuery =
    type === 'directory'
      ? null
      : type === 'uuid'
        ? { uuid: { $eq: q } }
        : type === 'hash'
          ? { hash: match }
          : type === 'all' && canBeId
            ? {
                $or: [
                  { searchText: match },
                  { uuid: { $eq: q } },
                  { hash: match },
                ],
              }
            : { searchText: match }
  const dirQuery =
    type === 'uuid' || type === 'hash'
      ? null
      : {
          $or: [
            { name: { $regex: escapedQuery, $options: 'i' } },
            { 'paths.relative': { $regex: escapedQuery, $options: 'i' } },
            { tags: { $regex: escapedQuery, $options: 'i' } },
          ],
        }
  return {
    fileQuery,
    dirQuery,
  }
}

module.exports = {
  escapeRegexString,
  buildQueries,
}
