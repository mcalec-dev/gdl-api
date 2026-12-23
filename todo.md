# todo

- integration with gallery-dl (via pwsh script or exe)
- app using native frameworks
- search autocomplete for frontend
- implement google oauth
- configurable grid layout for frontend files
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
- regression tests and tests in general

- public folder can be its own docker volume/folder

## tasks

- configurable fonts in the frontend settings:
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

- implement optional Bearer token authentication for API clients:
  - follow RFC 6750 for Authorization header handling
  - evaluate opaque API tokens versus JWTs
  - use `jose` if JWT support is needed (RFC 7519, RFC 8725)
  - implement token expiration, scopes, and revocation
  - add `bearerAuth` to the OpenAPI security schemes while retaining `cookieAuth`

- HTML sanitization:
  - partial: frontend `innerHTML` values are escaped, and word documents, html, and svg files are sandboxed with CSP
  - left: evaluate `sanitize-html`/`DOMPurify`/`xss` for client and server-side sanitization of untrusted HTML content

- MIME handling:
  - partial: files are served with their detected type and `nosniff`
  - left: svgs scanned before the xml header fix keep `application/xml` in the database, which listings and `/download` use
  - `forceRescan` in `tasks/sync.mjs` would refresh them, but nothing can turn it on yet

- use `ipaddr.js` for IPv4/IPv6 parsing, normalization, CIDR handling, and RFC 5952 formatting

- use `tough-cookie` for RFC 6265 cookie parsing, serialization, and validation

- build urls with `new URL()` instead of joining strings in the backend:
  - add one helper in `utils/urlUtils.js` and use it everywhere
  - links: `utils/search/searchDatabase.js`, `utils/file/listing.js`, `routes/api/random.js`, and the index routes for api, admin, auth, provider, and user
  - config: `server.js` (docs), `utils/sitemap.js`, `utils/passport.js`, and `utils/urlUtils.js`
  - watch for paths starting with `//` (switches host), a leading `/` (drops `BASE_PATH`), and invalid `Host` headers (throws)
  - compare the output before and after, with and without `BASE_PATH`, and keep the oauth callback urls identical

- move types into `.d.ts` files to prepare for typescript:
  - add `utils/file/typeGuards.d.ts` with real type guards like `param is Kernel`, and keep it in step with `typeGuards.js`
  - move typedefs out of `config.js`, the endpoints (`auth/provider.js`, `user/color.js`, `user/dashboard.js`), and the helpers in `utils/`
  - merge duplicates: `AuthenticatedUser` (3 versions), `UserColorObject` (2), and `ResizeInput` (2 different shapes)

- date and time handling:
  - retain native `Date` and `ms` for existing functionality
  - evaluate `luxon`/`date-fns`/`moment` if timezone-aware parsing, conversion, or formatting becomes necessary

- frontend:
  - evaluate Chart.js for dashboard and statistics visualizations

- replace `validator` with `@haraka/email-address`/`email-addresses` for email address syntax handling:
  - evaluate RFC 5321 SMTP envelope address validation
  - support RFC 5322 and RFC 6531 address formats where appropriate
  - add tests for quoted local-parts, internationalized addresses, and invalid formats
  - retain email ownership verification; syntax validation does not establish deliverability

- investigate Node.js single executable applications (SEA) for backend distribution:
  - evaluate Node.js built-in SEA support
  - evaluate `@vercel/ncc` or Rolldown for backend bundling
  - test native addon compatibility and external asset handling
  - determine the minimum supported Node.js version for distribution

## code cleanup

from the dead code review of the heavy endpoints. items marked (from reading) were not tested

### fix first

- `quality` and `q` do nothing on `/files`: values 1 to 3 give identical pixels for resize and gif, so make them work or remove them
- files two or more folders below the author skip the openapi checks:
  - partial: the route checks `scale` and `kernel` itself
  - left: the other query params are still unchecked there
- `scale` above `MAX_SCALE` or small enough for a 0px image returns 500 and should be 400, and gifs ignore `MAX_SCALE`
- links use the internal host when a proxy sends `X-Forwarded-Host`
- cached listing pages keep the urls of the first host that asked
- failed oauth logins redirect to `/` and ignore `BASE_PATH`
- `REDIS_CACHE_TTL_SECONDS=5m` becomes 300000 seconds
- `constructApiUrl` drops `/api` from the url
- pools save unknown file ids when none of the given files exist
- removing files from a pool skips deleted files when at least one given file still exists
- uploads (from reading):
  - nothing reads files back out of GridFS

### safe to delete

- `routes/api/files.js`:
  - the `!req.user` check in the root listing, `requireRole` already covers it
  - the `PAGINATION_LIMIT` fallback for folder listings without pagination
  - `shouldFetchMetadata`, it only splits the cache, and `meta`/`includeMetadata` in the docs
- `utils/video/convert.js`: `shouldConvertVideo`, `shouldConvertAudio`, `getExtension`, the `extension` fields, `codecAliasMap`, and the last audio fallback
- `utils/image/convert.js`: every format except gif, plus `w` and `h`
- `utils/image/resize.js`: the width/height paths and `normalizeResizeOptions`
- `utils/urlUtils.js`: the nine unused functions from `normalizeUrl` to `getApiUrl` and their private helpers
  - then remove `normalize-url`, `encodeurl`, and `@types/encodeurl`
- `utils/pathUtils.js`: `normalizeAndEncodePath` and `hasAllowedFileExtension`
- `utils/authUtils.js`: `requireAnyRole` and `requireAuth`
- `utils/file/listing.js`: the `isRoot` option and the second `DISALLOWED_DIRS` check
  - keep the `DISALLOWED_FILES` check, it catches dotfiles
- `utils/file/upsert.js`: the `isDirectory` option in `deleteEntry`
- cache clears for keys nothing writes: `pool:<uuid>:true` and `files:`
- small ones:
  - the second `currentUser.oauth` check when unlinking in `routes/api/auth/provider.js`
  - the `!req.user` check in `routes/api/admin/index.js`
  - the unreachable end of `findLimited` in `utils/search/repository.js`
  - unused exports `generateColor`, `requestLogger`, and `getSessionStore`

### merge duplicates

- root and folder listings in `routes/api/files.js`, about 110 nearly identical lines each (biggest win)
- the resize and metadata branches in `routes/api/files.js`, both already send through `sendImageStream`
- the file uuid lookup in `routes/api/pool.js`, it appears four times
- the provider check (four times) and scope options (twice) in `routes/api/auth/provider.js`
- the kernel list in `utils/file/typeGuards.js` and `utils/image/resize.js`
- `routes/api/uuid.js` queries both files and directories when only one is needed

### decide

- admin: 13 routes only return 501, and `topTags` and `flags` are always empty or 0 even though the dashboard shows them
- GridFS: `downloadFile`, `getFileInfo`, `deleteFile`, `listFiles`, and `fileExists` are unused, keep them if uploads will be served
- `UPSERT_ON_ACCESS=dir` does nothing because only file requests trigger it
