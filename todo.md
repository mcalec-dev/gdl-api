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

- content security policy for the site pages, today they only send an empty report-only header:
  - remove `lucide@latest` (unpkg) from `views/partials/head.ejs`, every page loads it and nothing uses it
  - host `oneko.js` with the site instead of loading it from sleepie.uk
  - use nonces for the inline scripts in `head.ejs`, replace the `onclick` in `modal.ejs`, and allow turnstile and umami
  - make the umami address and website id a setting, other installs report to the same umami today
  - no sanitizer is needed, all text is escaped. use `dompurify` if announcements ever allow html or markdown

- MIME handling (v0.9.1 or later, with the tests and admin routes):
  - partial: files are served with their detected type and `nosniff`
  - left: svgs scanned before the xml header fix keep `application/xml` in the database, which listings and `/download` use
  - `forceRescan` in `tasks/sync.mjs` would refresh them, but nothing can turn it on yet

- frontend bugs:
  - the statistics page never shows its content since v0.8.3, `stats.js` sets `hidden` but `stats.ejs` hides it with `display: none`
  - errors on the statistics and dashboard pages stay invisible for the same reason
  - icons in announcements ex. `:home:` show up as svg code, `announcements.js` escapes them after adding them

- frontend packages:
  - Chart.js for file count and size over time, only loaded on the statistics page (60 KB)
    - first: fix the statistics page and keep one snapshot per day, `persistStatsSnapshot()` overwrites the only one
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

from the iso/rfc review. the page csp, bearer tokens, and the two plain text errors are already listed in this file

### fix first

- session cookie on cacheable responses (RFC 9111):
  - logged in users get their session cookie with static files, which are `no-cache` but not `private`, so a shared cache could give it to someone else
  - serve static files before the session middleware in `server.js`, or mark them `private`
  - `/api` and `/sitemap.xml` are `public` and also send the cookie
  - html pages send no `Cache-Control`, use `private, no-cache`
- `If-Match` and `If-None-Match` are ignored when editing pools, announcements, and colors, so edits can overwrite each other (RFC 9110, mandatory)
- login says "User not found", "No password set for this account", or "Invalid password", which reveals which accounts exist. use one message, ideally with a 401
- accessibility (ISO/IEC 40500, WCAG 2.2):
  - add labels to the three buttons in `views/random.ejs` and the severity select in `views/admin.ejs`
  - fix the low contrast docs button and the two links marked only by color on the home page
  - test with a keyboard and screen reader, only an automated scan was done and it skipped `/docs/`

### smaller gaps

- `PUT` does partial updates for pools, announcements, and colors, that should be `PATCH` (breaking change if `PUT` is removed)
- `DELETE /pool/:uuid/files` relies on a request body, which proxies may drop (breaking change)
- register returns 204 and upload returns 200, both should be 201 (breaking change)
- wrong methods on page routes return 404 instead of 405 with `Allow`, and `/404/` returns 200
- `OPTIONS` sends no `Allow` header and returns 204 for unknown urls
- add `exposedHeaders` to cors so other sites can read `Link`, the paging headers, `RateLimit-*`, and `Retry-After`
- errors sent before helmet runs have no `nosniff` and show `X-Powered-By` (seen on 413, bad json and 429 are likely the same)
- use PKCE for the oauth logins (RFC 9700), github supports it, check discord first
- media types: `.m4a` should be `audio/mp4`, `.mka` `audio/matroska`, and `.yaml` `application/yaml`
- text files are always labelled utf-8, even when they use another encoding
- a 415 for an unknown `Content-Encoding` should list the supported ones in `Accept-Encoding`
- the `send` package accepts weak `If-Range` tags (RFC 9110, mandatory), low impact since clients may not send them
- `RateLimit-*` headers follow an old draft, wait for the final RFC

## code cleanup

from the dead code review of the heavy endpoints

### unused code

these are unused or have no effect, but some are still relevant and removing them could be a breaking change. confirm each one first, and search `.mjs` files too

- `routes/api/files.js`:
  - the `!req.user` check in the root listing, `requireRole` already covers it
  - the `PAGINATION_LIMIT` fallback for folder listings without pagination
  - `shouldFetchMetadata`, it only splits the cache, and `meta`/`includeMetadata` in the docs (api clients that send them would get a 400)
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

### merge duplicates

- root and folder listings in `routes/api/files.js`, about 110 nearly identical lines each (biggest win, after the tests)
- the resize and metadata branches in `routes/api/files.js`, both already send through `sendImageStream`
- the provider check (four times) and scope options (twice) in `routes/api/auth/provider.js` (later version, needs a real oauth login to test)
  - its two plain text errors should use `sendResponse.error` like the rest of the api

### planned

- admin (v0.9.1 or later, with the tests): 13 routes only return 501, and `topTags` and `flags` are always empty or 0 even though the dashboard shows them
- GridFS (v0.10.0, breaking change): save uploads as normal files or serve them, today they are stored but nothing reads them back. `downloadFile`, `getFileInfo`, `deleteFile`, `listFiles`, and `fileExists` are unused, keep them if uploads will be served
