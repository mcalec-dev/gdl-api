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
 * @returns {string}
 */
function buildRobots(
  origin,
  allowed = PUBLIC_PAGES,
  disallow = NON_PUBLIC_PAGES
) {
  allowed.map((page) => `Allow: ${page}`).join('\n')
  disallow.map((page) => `Disallow: ${page}`).join('\n')
  return (
    `User-agent: *\nAllow: ${allowed}\n` +
    `User-agent: *\nDisallow: ${disallow}\n` +
    `\nSitemap: ${origin}/sitemap.xml\n`
  )
}

module.exports = { PUBLIC_PAGES, buildSitemap, buildRobots, siteOrigin }
