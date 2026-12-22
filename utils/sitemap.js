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
 * @param {string} basePath
 * @param {string | undefined} nodeEnv
 */
function siteOrigin(host, basePath, nodeEnv) {
  const protocol = nodeEnv === 'production' ? 'https' : 'http'
  return `${protocol}://${host}${basePath || ''}`
}

/**
 * @param {string} origin
 * @param {string[]} [pages]
 * @returns {string}
 */
function buildSitemap(origin, pages = PUBLIC_PAGES) {
  const urls = pages
    .map((page) => `  <url><loc>${escapeXml(origin + page)}</loc></url>`)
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
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n')
}

module.exports = { PUBLIC_PAGES, buildSitemap, buildRobots, siteOrigin }
