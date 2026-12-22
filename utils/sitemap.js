const PUBLIC_PAGES = ['/', '/docs/', '/login/', '/register/']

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
function buildRobots(origin) {
  return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`
}

module.exports = { PUBLIC_PAGES, buildSitemap, buildRobots, siteOrigin }
