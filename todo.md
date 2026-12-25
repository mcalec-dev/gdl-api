# todo

- integration with gallery-dl (via pwsh script or exe)
- app using native frameworks
- search autocomplete for frontend
- implement google oauth
- configurable grid layout for frontend files
  - partial: the container width can be changed in the settings
  - left: grid column and row size, both are fixed at 200px in `public/js/files.js`
- typescript rewrite (planned for 1.0.0)
- replace the separate `:uuid` endpoint with model specific uuid endpoints that return the related database entry ex. `/files/:uuid` or `/directories/:uuid`
- add persistent "Last Accessed" and "Last Scanned" timestamps to file and directory models, update them from access and scan workflows, and use them for cleanup/management
- cron tasks for:
  - duplicate file checks
  - processing gallery-dl imports and retries
  - purging expired cache entries after cache invalidation support is added
    - partial: invalidation and the manual admin purge work, and redis keys expire on their own
    - left: add a cron task, or drop this if key expiry is enough
  - queued metadata and MIME/hash processing
    - partial: the nightly sync retries files with a pending hash
    - left: a real queue so new files do not wait for the next sync
- allow videos to be converted into gif format via `?gif=true` query param on `/files` endpoint
  - partial: `?gif=true` works for images only
  - left: video to gif through ffmpeg
- regression tests and tests in general (v0.9.1 or later)

- public folder can be its own docker volume/folder

## tasks

- configurable fonts in the frontend settings (v0.9.1):
  - offer the fonts already in `public/font` (Lexend, Montserrat, Open Sans, Roboto) plus the system font
  - keep the system font as the default so the site looks the same until a user picks one
  - add `font` to `Settings`, `FALLBACK_DEFAULTS`, and `public/json/default.json`
  - only accept known font names in `normalizeSettings()` and fall back to the default otherwise
  - add a font select to `views/partials/settings.ejs` and bind it in `updateSettings()`
  - save it in the existing `settings` cookie so it persists and works with "Reset Settings"
  - apply it with a `data-font` attribute on `<html>` that overrides `--font-sans` in `public/css/main.css`
  - set `data-font` early in `views/partials/head.ejs` so the page does not flash the wrong font on load
  - remove `tailwind.config.js` since Tailwind v4 ignores it, and check that prettier class sorting does not change
  - verify every font on each page, after a reload, after a reset, and with `BASE_PATH` set
  - later: save settings to the user account so they sync between devices

- HTTP content negotiation and media-type handling:
  - use Express 5's built-in `req.accepts()`, `req.acceptsEncodings()`, `req.acceptsLanguages()`, and `req.is()` where possible
  - evaluate `content-type` only for standalone RFC 9110 Content-Type parsing, formatting, and validation
  - evaluate `negotiator` only if lower-level negotiation is needed
  - follow the IANA media type registry and RFC 6838 registration rules

- validate every api url against `openapi.yaml`:
  - most paths are documented with a trailing slash, so `/api/auth/login/` is validated but `/api/auth/login` is not
  - documenting them without it covers both, but requests that are ignored today would get a 400 or 415 (breaking change)

- implement optional Bearer token authentication for API clients:
  - follow RFC 6750 for Authorization header handling
  - evaluate opaque API tokens versus JWTs
  - use `jose` if JWT support is needed (RFC 7519, RFC 8725)
  - implement token expiration, scopes, and revocation
  - add `bearerAuth` to the OpenAPI security schemes while retaining `cookieAuth`

- lucide icons bundled by vite, today 28 hand-copied icons are fetched from `public/icons.json` at runtime:
  - add `lucide` as a dev dependency and import icons by name (`import { Folder } from 'lucide'`), only the used ones are bundled (19 icons are 1 KB gzipped) and a misspelled name fails the build
    - never import the full `icons` object (110 KB gzipped), and use the current names instead of aliases (`House`, not `Home`)
  - add `iconSvg()` in `public/js/helpers/icons.js`, it returns the svg as a string without `width` and `height` and with stroke width 1.5, the lucide defaults would overflow the context menu
  - set `build.license` in `vite.config.mjs`, minifying removes the lucide license notice
  - replace `loadIcons()` in `files.js` and `random.js` with direct imports
  - keep the 28 announcement shortcodes like `:home:` in a `Map` in `public/js/helpers/shortcodes.js`, they are typed at runtime so vite can't find them
    - to decide: allow every lucide name instead, with a 110 KB download only when an announcement uses a shortcode
  - fill the menu and settings buttons from `navbar.js` and `settings.js`, vite does not process the ejs views
    - to decide: a gear for the settings button instead of the info icon
  - fix the image viewer buttons, all six have been blank since v0.8.3 (`eed4bc5`), and give them an `aria-label`
  - then remove `public/icons.json`, `getIcons()`, and `getIconAlias()`, confirm first since `/icons.json` is a public url (breaking change)
  - verify the files, random, and viewer pages, the context menu, unknown shortcodes and times like `10:30:45`, the vite dev server, and `BASE_PATH`

- content security policy for the site pages, today they only send an empty report-only header:
  - remove `lucide@latest` (unpkg) from `views/partials/head.ejs`, every page loads it and nothing uses it
  - host `oneko.js` with the site instead of loading it from sleepie.uk
  - use nonces for the inline scripts in `head.ejs`, replace the `onclick` in `modal.ejs`, and only allow umami and turnstile when `UMAMI_ENABLED` and `TURNSTILE_ENABLED` are on
  - no sanitizer is needed, all text is escaped. use `dompurify` if announcements ever allow html or markdown

- MIME handling (v0.9.1 or later, with the tests and admin routes):
  - partial: files are served with their detected type and `nosniff`
  - left: svgs scanned before the xml header fix keep `application/xml` in the database, which listings and `/download` use
  - `forceRescan` in `tasks/sync.mjs` would refresh them, but nothing can turn it on yet

- frontend packages:
  - Chart.js for file count and size over time, only loaded on the statistics page (60 KB)
    - first: keep one snapshot per day, `persistStatsSnapshot()` overwrites the only one
    - the tables already show the share of each file type and collection
  - `js-cookie` instead of `getCookie()` and `setCookie()` in `storage.js` (0.7 KB), it can read the settings that are already saved

- investigate Node.js single executable applications (SEA) for backend distribution:
  - evaluate Node.js built-in SEA support
  - evaluate `@vercel/ncc` or Rolldown for backend bundling
  - test native addon compatibility and external asset handling
  - determine the minimum supported Node.js version for distribution
    - partial: `package.json` requires node 24 or newer
    - left: confirm that it is enough for SEA

## standards compliance

from the iso/rfc review. the page csp and bearer tokens are already listed in this file

### fix first

- accessibility (ISO/IEC 40500, WCAG 2.2):
  - fix the low contrast docs button and the two links marked only by color on the home page
  - test with a keyboard and screen reader, only an automated scan was done and it skipped `/docs/`

### smaller gaps

- `DELETE /pool/:uuid/files` relies on a request body, which proxies may drop (breaking change)
- register returns 204 and upload returns 200, both should be 201 (breaking change)
- wrong methods on page routes return 404 instead of 405 with `Allow`, and `/404/` returns 200
- `OPTIONS` sends no `Allow` header and returns 204 for unknown urls
- add `exposedHeaders` to cors so other sites can read `Link`, `ETag`, the paging headers, `RateLimit-*`, and `Retry-After`
- text files are always labelled utf-8, even when they use another encoding
- `RateLimit-*` headers follow an old draft, wait for the final RFC

## code cleanup

from the dead code review of the heavy endpoints

### unused code

these are unused or have no effect, but some are still relevant and removing them could be a breaking change. confirm each one first, and search `.mjs` files too

- `utils/file/listingResponse.js`: the `PAGINATION_LIMIT` fallback for listings without pagination
- `utils/video/convert.js`: `shouldConvertVideo`, `shouldConvertAudio`, `getExtension`, the `extension` fields, `codecAliasMap`, and the last audio fallback
- `utils/image/convert.js`: every format except gif, plus `w` and `h`
- `utils/image/resize.js`: the width/height paths and `normalizeResizeOptions`
- `utils/urlUtils.js`: the nine unused functions from `normalizeUrl` to `getApiUrl` and their private helpers
  - then remove `normalize-url`, `encodeurl`, and `@types/encodeurl`
- `utils/pathUtils.js`: `normalizeAndEncodePath` and `hasAllowedFileExtension`
- `utils/authUtils.js`: `requireAnyRole` and `requireAuth`
- `utils/file/listing.js`: the `isRoot` option and the second `DISALLOWED_DIRS` check
  - keep the `DISALLOWED_FILES` check, it catches dotfiles
- cache clears for keys nothing writes: `pool:<uuid>:true` and `files:`
- small ones:
  - the second `currentUser.oauth` check when unlinking in `routes/api/auth/provider.js`
  - the `!req.user` check in `routes/api/admin/index.js`
  - the unreachable end of `findLimited` in `utils/search/repository.js`
  - unused exports `generateColor`, `requestLogger`, and `getSessionStore`

### planned

- admin (v0.9.1 or later, with the tests): 13 routes only return 501, and `topTags` and `flags` are always empty or 0 even though the dashboard shows them
- GridFS (v0.10.0, breaking change): save uploads as normal files or serve them, today they are stored but nothing reads them back. `downloadFile`, `getFileInfo`, `deleteFile`, `listFiles`, and `fileExists` are unused, keep them if uploads will be served
