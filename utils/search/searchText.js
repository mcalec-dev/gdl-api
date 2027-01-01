const File = require('../../models/File')
const log = require('../logHandler')
const { FIELD_GROUPS } = require('./scoring')

// ids and hashes have their own query clauses
const TEXT_FIELDS = FIELD_GROUPS.flatMap(({ fields }) => fields).filter(
  (field) => field !== 'uuid' && field !== 'hash'
)
const BATCH_SIZE = 1000

/**
 * The strings a query on a dotted path would look at, going through lists the
 * way MongoDB does.
 *
 * @param {any} value
 * @param {string[]} keys
 * @returns {string[]}
 */
function stringsAt(value, keys) {
  if (Array.isArray(value)) {
    return value.flatMap((item) => stringsAt(item, keys))
  }
  if (keys.length === 0) return typeof value === 'string' ? [value] : []
  return stringsAt(value?.[keys[0]], keys.slice(1))
}

/**
 * Everything a file can be searched by, as one string. Searching one field is
 * much faster than searching each of them.
 *
 * @param {any} record a plain object, not a mongoose document
 */
function buildSearchText(record) {
  const strings = TEXT_FIELDS.flatMap((field) =>
    stringsAt(record, field.split('.'))
  )
  return [...new Set(strings)].join('\n')
}

/** Fills in the records that were saved before they had a search text. */
async function addMissingSearchText() {
  let added = 0
  /** @type {any[]} */
  let batch = []
  const write = async () => {
    await File.bulkWrite(batch)
    added += batch.length
    batch = []
  }
  for await (const record of File.find({ searchText: null }).lean().cursor()) {
    batch.push({
      updateOne: {
        filter: { _id: record._id },
        update: { $set: { searchText: buildSearchText(record) } },
      },
    })
    if (batch.length === BATCH_SIZE) await write()
  }
  if (batch.length > 0) await write()
  if (added > 0) log.info(`Added search text to ${added} file record(s)`)
}

module.exports = { buildSearchText, addMissingSearchText }
