const { buildUrl } = require('./urlUtils')

const PUBLIC_PAGES = ['/', '/docs/', '/login/', '/register/']
const NON_PUBLIC_PAGES = ['/api/', '/files/', '/admin/', '/dashboard/']

/** @param {string} value */
function escapeXml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * @param {string} host
 * @param {string | undefined} nodeEnv
 */
function siteOrigin(host, nodeEnv) {
  const protocol = nodeEnv === 'production' ? 'https' : 'http'
  return `${protocol}://${host}`
}

/**
 * @param {string} origin
 * @param {string} [basePath]
 * @param {string[]} [pages]
 * @returns {string}
 */
function buildSitemap(origin, basePath = '', pages = PUBLIC_PAGES) {
  const urls = pages
    .map(
      (page) =>
        `  <url><loc>${escapeXml(buildUrl(origin, basePath + page))}</loc></url>`
    )
    .join('\n')
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    `${urls}\n` +
    '</urlset>\n'
  )
}

/**
 * @param {string} origin
 * @param {string} [basePath]
 * @param {string[]} [allowed]
 * @param {string[]} [disallowed]
 * @returns {string}
 */
function buildRobots(
  origin,
  basePath = '',
  allowed = PUBLIC_PAGES,
  disallowed = NON_PUBLIC_PAGES
) {
  return [
    'User-agent: *',
    ...allowed.map((page) => `Allow: ${basePath}${page}`),
    ...disallowed.map((page) => `Disallow: ${basePath}${page}`),
    '',
    `Sitemap: ${buildUrl(origin, `${basePath}/sitemap.xml`)}`,
    '',
  ].join('\n')
}

module.exports = { PUBLIC_PAGES, buildSitemap, buildRobots, siteOrigin }
