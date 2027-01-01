/**
 * Points for an exact match, a match at the start and a match anywhere. Only the
 * first field that matches in a group counts, so every field is listed once.
 *
 * @type {{ points: [number, number, number], fields: string[] }[]}
 */
const FIELD_GROUPS = [
  { points: [60, 40, 25], fields: ['name'] },
  { points: [40, 20, 10], fields: ['paths.relative'] },
  { points: [40, 20, 10], fields: ['collection'] },
  { points: [40, 20, 10], fields: ['author'] },
  { points: [20, 20, 20], fields: ['tags'] },
  { points: [50, 30, 30], fields: ['uuid'] },
  { points: [50, 30, 15], fields: ['hash'] },
  { points: [60, 40, 25], fields: ['sidecar.title'] },
  {
    points: [50, 30, 20],
    fields: [
      'sidecar.name',
      'sidecar.comic_name',
      'sidecar.episode_name',
      'sidecar.music.title',
    ],
  },
  {
    points: [15, 15, 15],
    fields: [
      'sidecar.description',
      'sidecar.text',
      'sidecar.caption',
      'sidecar.desc',
      'sidecar.body',
      'sidecar.summary',
      'meta.xmpAsString',
    ],
  },
  {
    points: [40, 20, 10],
    fields: [
      'sidecar.username',
      'sidecar.author_name',
      'sidecar.artist',
      'sidecar.fullname',
    ],
  },
  {
    points: [40, 20, 10],
    fields: [
      'sidecar.author.name',
      'sidecar.author.nick',
      'sidecar.author.handle',
      'sidecar.author.displayName',
    ],
  },
  {
    points: [40, 20, 10],
    fields: [
      'sidecar.user.name',
      'sidecar.user.nick',
      'sidecar.user.username',
      'sidecar.user.full_name',
    ],
  },
  {
    points: [40, 20, 10],
    fields: [
      'sidecar.blog_name',
      'sidecar.blog.name',
      'sidecar.blog.title',
      'sidecar.board.name',
    ],
  },
  {
    points: [30, 15, 8],
    fields: [
      'sidecar.genre',
      'sidecar.species',
      'sidecar.fa_category',
      'sidecar.rating',
    ],
  },
  { points: [20, 20, 20], fields: ['sidecar.search_tags'] },
  // short tokens like png or srgb, a match in the middle means nothing
  { points: [20, 10, 0], fields: ['meta.format', 'meta.space'] },
]

/**
 * Sidecar files come from other tools, so a value can be a number or a list.
 *
 * @param {any} result
 * @param {string} field
 */
function fieldText(result, field) {
  const value = field.split('.').reduce((part, key) => part?.[key], result)
  const text = Array.isArray(value) ? value.join(' ') : value
  return typeof text === 'string' || typeof text === 'number'
    ? String(text).toLowerCase()
    : ''
}

/** @param {string} text @param {string} query @param {[number, number, number]} points */
function matchPoints(text, query, [exact, start, anywhere]) {
  if (text === query) return exact
  if (text.startsWith(query)) return start
  return text.includes(query) ? anywhere : 0
}

/** @param {any} result @param {string} queryStr @param {string} type @param {string} searchType */
function scoreResult(result, queryStr, type, searchType) {
  let score = 0
  const uuid = fieldText(result, 'uuid')
  const hash = fieldText(result, 'hash')
  if (searchType === 'uuid') {
    score += matchPoints(uuid, queryStr, [100, 80, 80])
  } else if (searchType === 'hash') {
    score += matchPoints(hash, queryStr, [100, 80, 60])
  } else {
    for (const { points, fields } of FIELD_GROUPS) {
      for (const field of fields) {
        const matched = matchPoints(fieldText(result, field), queryStr, points)
        score += matched
        if (matched > 0) break
      }
    }
    if (searchType === type) score += 10
    if (searchType === 'all') {
      if (uuid === queryStr) score += 50
      if (hash.includes(queryStr)) score += 30
    }
  }
  if (fieldText(result, 'name').length <= 3) {
    if (type === 'file') score -= 10
    if (type === 'directory') score -= 5
  }
  return Math.max(0, score)
}

module.exports = { FIELD_GROUPS, scoreResult }
