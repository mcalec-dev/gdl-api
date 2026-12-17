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
  - queued metadata and MIME/hash processing
  - sidecar metadata file checks
- add cache control configuration for `sendResponse`
- allow videos to be converted into gif format via `?gif=true` query param on `/files` endpoint
- regression tests and tests in general
- fix user modified since it should update the cookie expire date and sessions modified date too
- public folder can be its own docker volume/folder

## tasks

- migrate the remaining CSS asset pipeline to Vite (v0.9):
  - add Vite CSS entry points for Tailwind, `globals.css`, and `files.css`
  - integrate Tailwind v4 into the Vite build
  - load generated stylesheets through the Vite manifest in `views/partials/head.ejs`
  - verify development mode, production builds, stylesheet ordering, and `BASE_PATH` deployments
  - remove the legacy `tailwind:minify` and `css:minify` scripts
  - remove `utils/minify.js`, `clean-css`, `@types/clean-css`, `fast-glob`, and `@tailwindcss/cli` once unused
  - remove obsolete `public/css/min` assets after checking references
  - remove `public/css/tailwind.css` and `public/css/globals.css` once unused

- HTTP content negotiation and media-type handling:
  - use Express 5's built-in `req.accepts()` methods where possible
  - evaluate `content-type` for RFC 9110 Content-Type parsing, formatting, and validation
  - evaluate `negotiator` only if lower-level negotiation is needed
  - follow the IANA media type registry and RFC 6838 registration rules

- implement optional Bearer token authentication for API clients:
  - follow RFC 6750 for Authorization header handling
  - evaluate opaque API tokens versus JWTs
  - use `jose` if JWT support is needed (RFC 7519, RFC 8725)
  - implement token expiration, scopes, and revocation
  - add `bearerAuth` to the OpenAPI security schemes while retaining `cookieAuth`

- pm2:
  - keep as deployment tooling, not an application dependency
  - maintain and verify `ecosystem.config.js`

- sitemap:
  - evaluate `sitemap` for implementing a public sitemap
  - exclude authenticated pages and private file listings

- HTML sanitization:
  - audit untrusted HTML rendering and insertion points
  - retain EJS escaping and DOM `textContent` where possible
  - evaluate `sanitize-html`/`DOMPurify`/`xss` for client and server-side sanitization of untrusted HTML content

- use `ipaddr.js` for IPv4/IPv6 parsing, normalization, CIDR handling, and RFC 5952 formatting
- use `http-errors` for standardized HTTP error handling and response generation
- use `tough-cookie` for RFC 6265 cookie parsing, serialization, and validation

- HTTP and types:
  - use Express 5 `req.accepts()`, `req.acceptsEncodings()`, `req.acceptsLanguages()`, and `req.is()` where possible
  - evaluate `content-type` only for standalone Content-Type parsing and serialization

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

- finish MIME handling throughout the file-serving pipeline:
  - centralize MIME detection and normalization through `utils/file/mimeAndHash.js`
  - use detected MIME types instead of extension-only fallbacks
  - explicitly set output MIME types for transformed images and GIF conversions
  - verify MIME types for audio/video transcoding and streamed downloads
  - preserve `X-Content-Type-Options: nosniff`
