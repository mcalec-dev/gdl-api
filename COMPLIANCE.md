# Standards compliance

The standards, specs and formats the API uses, checked against the code of version 0.9.0 on 2026-12-25.

This is a self-made list, not a certification. It covers the server and what it sends, not the web pages. Many formats are handled by packages (`express`, `sharp`, FFmpeg), which were not tested against the full standards.

What the support column means:

- **yes**: used, with no known gap in the parts the API uses
- **partial**: used, with a known gap or only in part, explained in its section
- **draft**: follows a draft, not a finished standard
- **optional**: off unless a setting turns it on

## Count

There are **94** standards: 78 yes, 12 partial, 3 draft and 1 optional. A standard published by two groups is counted once.

| Published by |  Count |
| ------------ | -----: |
| IETF RFC     |     53 |
| ISO/IEC      |      7 |
| W3C          |      5 |
| AOMedia      |      3 |
| IETF draft   |      3 |
| WHATWG       |      3 |
| Ecma         |      2 |
| ITU-T        |      2 |
| CIPA         |      1 |
| IEEE         |      1 |
| NIST         |      1 |
| Unicode      |      1 |
| Other        |     12 |
| **Total**    | **94** |

## All standards

|   # | Standard                                                                                     | Title                                                          | Published by | Support  | Reference                                                                             |
| --: | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ------------ | -------- | ------------------------------------------------------------------------------------- |
|   1 | [RFC 9110](#rfc-9110)                                                                        | HTTP Semantics                                                 | IETF RFC     | partial  | [link](https://www.rfc-editor.org/rfc/rfc9110.html)                                   |
|   2 | [RFC 9111](#rfc-9111)                                                                        | HTTP Caching                                                   | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc9111.html)                                   |
|   3 | [RFC 9112](#rfc-9112)                                                                        | HTTP/1.1                                                       | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc9112.html)                                   |
|   4 | [RFC 5789](#rfc-5789)                                                                        | PATCH Method for HTTP                                          | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc5789.html)                                   |
|   5 | [RFC 6585](#rfc-6585)                                                                        | Additional HTTP Status Codes                                   | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc6585.html)                                   |
|   6 | [RFC 9457](#rfc-9457)                                                                        | Problem Details for HTTP APIs                                  | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc9457.html)                                   |
|   7 | [RFC 8288](#rfc-8288)                                                                        | Web Linking                                                    | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc8288.html)                                   |
|   8 | [RFC 6266](#rfc-6266)                                                                        | Content-Disposition in HTTP                                    | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc6266.html)                                   |
|   9 | [RFC 8187](#rfc-8187)                                                                        | Character Encoding for HTTP Header Parameters                  | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc8187.html)                                   |
|  10 | [RFC 7578](#rfc-7578)                                                                        | multipart/form-data                                            | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc7578.html)                                   |
|  11 | [RFC 9309](#rfc-9309)                                                                        | Robots Exclusion Protocol                                      | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc9309.html)                                   |
|  12 | [RateLimit headers, draft 06](#ratelimit-headers-draft-06)                                   | RateLimit Header Fields for HTTP                               | IETF draft   | draft    | [link](https://datatracker.ietf.org/doc/html/draft-ietf-httpapi-ratelimit-headers-06) |
|  13 | [RFC 6265](#rfc-6265)                                                                        | HTTP State Management Mechanism                                | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc6265.html)                                   |
|  14 | [RFC 6265bis, draft 22](#rfc-6265bis-draft-22)                                               | Cookies: HTTP State Management Mechanism                       | IETF draft   | draft    | [link](https://datatracker.ietf.org/doc/draft-ietf-httpbis-rfc6265bis/)               |
|  15 | [RFC 6797](#rfc-6797)                                                                        | HTTP Strict Transport Security (HSTS)                          | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc6797.html)                                   |
|  16 | [RFC 7034](#rfc-7034)                                                                        | X-Frame-Options                                                | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc7034.html)                                   |
|  17 | [RFC 6749](#rfc-6749)                                                                        | OAuth 2.0 Authorization Framework                              | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc6749.html)                                   |
|  18 | [RFC 7636](#rfc-7636)                                                                        | Proof Key for Code Exchange (PKCE)                             | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc7636.html)                                   |
|  19 | [RFC 6750](#rfc-6750)                                                                        | OAuth 2.0 Bearer Token Usage                                   | IETF RFC     | partial  | [link](https://www.rfc-editor.org/rfc/rfc6750.html)                                   |
|  20 | [RFC 2104](#rfc-2104)                                                                        | HMAC: Keyed-Hashing for Message Authentication                 | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc2104.html)                                   |
|  21 | [FIPS 180-4](#fips-180-4)                                                                    | Secure Hash Standard                                           | NIST         | yes      | [link](https://csrc.nist.gov/pubs/fips/180-4/upd1/final)                              |
|  22 | [RFC 1321](#rfc-1321)                                                                        | The MD5 Message-Digest Algorithm                               | IETF RFC     | optional | [link](https://www.rfc-editor.org/rfc/rfc1321.html)                                   |
|  23 | [bcrypt](#bcrypt)                                                                            | A Future-Adaptable Password Scheme                             | Other        | yes      | [link](https://www.usenix.org/legacy/event/usenix99/provos.html)                      |
|  24 | [Fetch](#fetch)                                                                              | Fetch Standard                                                 | WHATWG       | partial  | [link](https://fetch.spec.whatwg.org/)                                                |
|  25 | [HTML](#html)                                                                                | HTML Standard                                                  | WHATWG       | yes      | [link](https://html.spec.whatwg.org/multipage/)                                       |
|  26 | [CSP Level 3](#csp-level-3)                                                                  | Content Security Policy Level 3                                | W3C          | partial  | [link](https://www.w3.org/TR/CSP3/)                                                   |
|  27 | [Referrer Policy](#referrer-policy)                                                          | Referrer Policy                                                | W3C          | yes      | [link](https://www.w3.org/TR/referrer-policy/)                                        |
|  28 | [Fetch Metadata](#fetch-metadata)                                                            | Fetch Metadata Request Headers                                 | W3C          | yes      | [link](https://www.w3.org/TR/fetch-metadata/)                                         |
|  29 | [RFC 8259](#rfc-8259)                                                                        | The JavaScript Object Notation (JSON) Data Interchange Format  | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc8259.html)                                   |
|  30 | [RFC 3629](#rfc-3629)                                                                        | UTF-8, a transformation format of ISO 10646                    | IETF RFC     | partial  | [link](https://www.rfc-editor.org/rfc/rfc3629.html)                                   |
|  31 | [RFC 4648](#rfc-4648)                                                                        | Base16, Base32, and Base64 Data Encodings                      | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc4648.html)                                   |
|  32 | [RFC 9562](#rfc-9562)                                                                        | Universally Unique IDentifiers (UUIDs)                         | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc9562.html)                                   |
|  33 | [ISO 8601-1:2019](#iso-8601-12019)                                                           | Date and time, Part 1: Basic rules                             | ISO/IEC      | yes      | [link](https://www.iso.org/standard/70907.html)                                       |
|  34 | [RFC 3339](#rfc-3339)                                                                        | Date and Time on the Internet: Timestamps                      | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc3339.html)                                   |
|  35 | [RFC 3986](#rfc-3986)                                                                        | Uniform Resource Identifier (URI): Generic Syntax              | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc3986.html)                                   |
|  36 | [URL](#url)                                                                                  | URL Standard                                                   | WHATWG       | yes      | [link](https://url.spec.whatwg.org/)                                                  |
|  37 | [RFC 2397](#rfc-2397)                                                                        | The "data" URL scheme                                          | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc2397.html)                                   |
|  38 | [RFC 5321](#rfc-5321)                                                                        | Simple Mail Transfer Protocol                                  | IETF RFC     | partial  | [link](https://www.rfc-editor.org/rfc/rfc5321.html)                                   |
|  39 | [UAX #15](#uax-15)                                                                           | Unicode Normalization Forms                                    | Unicode      | yes      | [link](https://www.unicode.org/reports/tr15/)                                         |
|  40 | [ECMA-262](#ecma-262)                                                                        | ECMAScript Language Specification                              | Ecma         | yes      | [link](https://ecma-international.org/publications-and-standards/standards/ecma-262/) |
|  41 | [ECMA-402](#ecma-402)                                                                        | ECMAScript Internationalization API                            | Ecma         | yes      | [link](https://ecma-international.org/publications-and-standards/standards/ecma-402/) |
|  42 | [XML 1.0](#xml-10)                                                                           | Extensible Markup Language 1.0 (Fifth Edition)                 | W3C          | yes      | [link](https://www.w3.org/TR/xml/)                                                    |
|  43 | [Sitemaps 0.9](#sitemaps-09)                                                                 | Sitemaps XML format                                            | Other        | yes      | [link](https://www.sitemaps.org/protocol.html)                                        |
|  44 | [xxHash64](#xxhash64)                                                                        | xxHash fast digest algorithm                                   | Other        | yes      | [link](https://github.com/Cyan4973/xxHash/blob/dev/doc/xxhash_spec.md)                |
|  45 | [OpenAPI 3.0.3](#openapi-303)                                                                | OpenAPI Specification                                          | Other        | partial  | [link](https://spec.openapis.org/oas/v3.0.3.html)                                     |
|  46 | [JSON Schema, Wright draft 00](#json-schema-wright-draft-00)                                 | JSON Schema: A Media Type for Describing JSON Documents        | IETF draft   | draft    | [link](https://datatracker.ietf.org/doc/html/draft-wright-json-schema-00)             |
|  47 | [YAML 1.2](#yaml-12)                                                                         | YAML Ain't Markup Language 1.2.2                               | Other        | yes      | [link](https://yaml.org/spec/1.2.2/)                                                  |
|  48 | [SemVer 2.0.0](#semver-200)                                                                  | Semantic Versioning                                            | Other        | yes      | [link](https://semver.org/spec/v2.0.0.html)                                           |
|  49 | [SPDX License List](#spdx-license-list)                                                      | SPDX license identifiers                                       | Other        | yes      | [link](https://spdx.org/licenses/)                                                    |
|  50 | [POSIX crontab](#posix-crontab)                                                              | IEEE Std 1003.1-2024, crontab                                  | IEEE         | yes      | [link](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html)       |
|  51 | [RFC 1950](#rfc-1950)                                                                        | ZLIB Compressed Data Format                                    | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc1950.html)                                   |
|  52 | [RFC 1951](#rfc-1951)                                                                        | DEFLATE Compressed Data Format                                 | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc1951.html)                                   |
|  53 | [RFC 1952](#rfc-1952)                                                                        | GZIP file format                                               | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc1952.html)                                   |
|  54 | [RFC 7932](#rfc-7932)                                                                        | Brotli Compressed Data Format                                  | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc7932.html)                                   |
|  55 | [RFC 8878](#rfc-8878)                                                                        | Zstandard Compression                                          | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc8878.html)                                   |
|  56 | [RFC 4291](#rfc-4291)                                                                        | IP Version 6 Addressing Architecture                           | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc4291.html)                                   |
|  57 | [RFC 5952](#rfc-5952)                                                                        | IPv6 Address Text Representation                               | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc5952.html)                                   |
|  58 | [RFC 1918](#rfc-1918)                                                                        | Address Allocation for Private Internets                       | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc1918.html)                                   |
|  59 | [RFC 4193](#rfc-4193)                                                                        | Unique Local IPv6 Unicast Addresses                            | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc4193.html)                                   |
|  60 | [RFC 3927](#rfc-3927)                                                                        | IPv4 Link-Local Addresses                                      | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc3927.html)                                   |
|  61 | [RFC 6838](#rfc-6838)                                                                        | Media Type Specifications and Registration Procedures          | IETF RFC     | partial  | [link](https://www.rfc-editor.org/rfc/rfc6838.html)                                   |
|  62 | [RFC 2046](#rfc-2046)                                                                        | MIME Part Two: Media Types                                     | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc2046.html)                                   |
|  63 | [RFC 6839](#rfc-6839)                                                                        | Additional Media Type Structured Syntax Suffixes               | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc6839.html)                                   |
|  64 | [RFC 7303](#rfc-7303)                                                                        | XML Media Types                                                | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc7303.html)                                   |
|  65 | [RFC 9512](#rfc-9512)                                                                        | YAML Media Type                                                | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc9512.html)                                   |
|  66 | [RFC 4337](#rfc-4337)                                                                        | MIME Type Registration for MPEG-4                              | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc4337.html)                                   |
|  67 | [RFC 3003](#rfc-3003)                                                                        | The audio/mpeg Media Type                                      | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc3003.html)                                   |
|  68 | [RFC 5334](#rfc-5334)                                                                        | Ogg Media Types                                                | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc5334.html)                                   |
|  69 | [JPEG (ISO/IEC 10918-1)](#jpeg-isoiec-10918-1)                                               | Digital compression and coding of continuous-tone still images | ISO/IEC      | yes      | [link](https://www.iso.org/standard/18902.html)                                       |
|  70 | [PNG](#png)                                                                                  | Portable Network Graphics (Third Edition)                      | W3C          | yes      | [link](https://www.w3.org/TR/png-3/)                                                  |
|  71 | [RFC 9649](#rfc-9649)                                                                        | WebP Image Format                                              | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc9649.html)                                   |
|  72 | [AVIF](#avif)                                                                                | AV1 Image File Format                                          | AOMedia      | yes      | [link](https://aomediacodec.github.io/av1-avif/)                                      |
|  73 | [GIF89a](#gif89a)                                                                            | Graphics Interchange Format, Version 89a                       | Other        | yes      | [link](https://www.w3.org/Graphics/GIF/spec-gif89a.txt)                               |
|  74 | [Exif](#exif)                                                                                | CIPA DC-008, Exchangeable image file format                    | CIPA         | yes      | [link](https://www.cipa.jp/e/std/std-sec.html)                                        |
|  75 | [Office Open XML (ISO/IEC 29500-1)](#office-open-xml-isoiec-29500-1)                         | Office Open XML File Formats, Part 1                           | ISO/IEC      | partial  | [link](https://www.iso.org/standard/85626.html)                                       |
|  76 | [ISO base media file format (ISO/IEC 14496-12)](#iso-base-media-file-format-isoiec-14496-12) | Part 12: ISO base media file format                            | ISO/IEC      | yes      | [link](https://www.iso.org/standard/85596.html)                                       |
|  77 | [MP4 (ISO/IEC 14496-14)](#mp4-isoiec-14496-14)                                               | Part 14: MP4 file format                                       | ISO/IEC      | yes      | [link](https://www.iso.org/standard/79110.html)                                       |
|  78 | [QuickTime](#quicktime)                                                                      | QuickTime File Format                                          | Other        | yes      | [link](https://developer.apple.com/documentation/quicktime-file-format)               |
|  79 | [RFC 9559](#rfc-9559)                                                                        | Matroska Media Container Format                                | IETF RFC     | partial  | [link](https://www.rfc-editor.org/rfc/rfc9559.html)                                   |
|  80 | [RFC 8794](#rfc-8794)                                                                        | Extensible Binary Meta Language                                | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc8794.html)                                   |
|  81 | [WebM](#webm)                                                                                | WebM Container Guidelines                                      | Other        | partial  | [link](https://www.webmproject.org/docs/container/)                                   |
|  82 | [RFC 3533](#rfc-3533)                                                                        | The Ogg Encapsulation Format                                   | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc3533.html)                                   |
|  83 | [RFC 7845](#rfc-7845)                                                                        | Ogg Encapsulation for the Opus Audio Codec                     | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc7845.html)                                   |
|  84 | [H.264](#h264)                                                                               | Advanced video coding                                          | ITU-T        | yes      | [link](https://www.itu.int/rec/T-REC-H.264)                                           |
|  85 | [H.265](#h265)                                                                               | High efficiency video coding                                   | ITU-T        | yes      | [link](https://www.itu.int/rec/T-REC-H.265)                                           |
|  86 | [RFC 6386](#rfc-6386)                                                                        | VP8 Data Format and Decoding Guide                             | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc6386.html)                                   |
|  87 | [VP9](#vp9)                                                                                  | VP9 Bitstream and Decoding Process                             | Other        | yes      | [link](https://www.webmproject.org/vp9/)                                              |
|  88 | [AV1](#av1)                                                                                  | AV1 Bitstream and Decoding Process                             | AOMedia      | yes      | [link](https://aomediacodec.github.io/av1-spec/)                                      |
|  89 | [AV1 in MP4](#av1-in-mp4)                                                                    | AV1 Codec ISO Media File Format Binding                        | AOMedia      | yes      | [link](https://aomediacodec.github.io/av1-isobmff/)                                   |
|  90 | [AAC (ISO/IEC 14496-3)](#aac-isoiec-14496-3)                                                 | Part 3: Audio                                                  | ISO/IEC      | yes      | [link](https://www.iso.org/standard/76383.html)                                       |
|  91 | [MP3 (ISO/IEC 11172-3)](#mp3-isoiec-11172-3)                                                 | MPEG-1 Part 3: Audio                                           | ISO/IEC      | yes      | [link](https://www.iso.org/standard/22412.html)                                       |
|  92 | [RFC 6716](#rfc-6716)                                                                        | Definition of the Opus Audio Codec                             | IETF RFC     | yes      | [link](https://www.rfc-editor.org/rfc/rfc6716.html)                                   |
|  93 | [Vorbis](#vorbis)                                                                            | Vorbis I specification                                         | Other        | yes      | [link](https://xiph.org/vorbis/doc/Vorbis_I_spec.html)                                |
|  94 | [RFC 9639](#rfc-9639)                                                                        | Free Lossless Audio Codec (FLAC)                               | IETF RFC     | partial  | [link](https://www.rfc-editor.org/rfc/rfc9639.html)                                   |

## HTTP

### RFC 9110

[HTTP Semantics](https://www.rfc-editor.org/rfc/rfc9110.html)

- Used for: Methods, status codes, `Allow` on a 405, `WWW-Authenticate` on a 401, `Accept-Encoding` on a 415, `Location` on a 201, `Vary`, range requests, and conditional requests with `ETag`, `If-Match`, `If-None-Match` and `If-Range`.
- Code: [`utils/resUtils.js`](utils/resUtils.js), [`utils/preconditions.js`](utils/preconditions.js), [`utils/methodNotAllowed.js`](utils/methodNotAllowed.js), [`server.js`](server.js)
- Gap: Register answers 204 and upload answers 200 where 201 fits better, wrong methods on page routes answer 404 instead of 405, `OPTIONS` sends no `Allow`, and `DELETE /pool/:uuid/files` needs a request body. The `Cookie` scheme in `WWW-Authenticate` is not in the IANA registry.

### RFC 9111

[HTTP Caching](https://www.rfc-editor.org/rfc/rfc9111.html)

- Used for: `Cache-Control` policies for each route. API errors are always `no-store`, and responses that can carry a session cookie are never `public`.
- Code: [`utils/cacheControl.js`](utils/cacheControl.js), [`utils/resUtils.js`](utils/resUtils.js)

### RFC 9112

[HTTP/1.1](https://www.rfc-editor.org/rfc/rfc9112.html)

- Used for: The message format, handled by the Node.js `http` server. HTTPS is left to the reverse proxy.
- Code: [`server.js`](server.js)

### RFC 5789

[PATCH Method for HTTP](https://www.rfc-editor.org/rfc/rfc5789.html)

- Used for: Partial edits of pools, announcements and the user color.
- Code: [`routes/api/pool.js`](routes/api/pool.js), [`routes/api/admin/announcements.js`](routes/api/admin/announcements.js), [`routes/api/user/color.js`](routes/api/user/color.js)

### RFC 6585

[Additional HTTP Status Codes](https://www.rfc-editor.org/rfc/rfc6585.html)

- Used for: `429 Too Many Requests` from the rate limiter, sent with `Retry-After`.
- Code: [`server.js`](server.js)

### RFC 9457

[Problem Details for HTTP APIs](https://www.rfc-editor.org/rfc/rfc9457.html)

- Used for: Every API error is sent as `application/problem+json` with `type`, `title`, `status` and `detail`. Some endpoints add a `message` member with the same text.
- Code: [`utils/resUtils.js`](utils/resUtils.js), [`openapi.yaml`](openapi.yaml)

### RFC 8288

[Web Linking](https://www.rfc-editor.org/rfc/rfc8288.html)

- Used for: `Link` headers with `rel="prev"` and `rel="next"` on paged lists.
- Code: [`utils/file/listingResponse.js`](utils/file/listingResponse.js), [`routes/api/pool.js`](routes/api/pool.js)

### RFC 6266

[Content-Disposition in HTTP](https://www.rfc-editor.org/rfc/rfc6266.html)

- Used for: File names for downloads and for converted images, audio and video.
- Code: [`routes/api/download.js`](routes/api/download.js), [`routes/api/files.js`](routes/api/files.js), [`utils/video/stream.js`](utils/video/stream.js)

### RFC 8187

[Character Encoding for HTTP Header Parameters](https://www.rfc-editor.org/rfc/rfc8187.html)

- Used for: The `filename*=UTF-8''...` form for names that are not plain Latin text, written by the `content-disposition` package.
- Code: [`routes/api/download.js`](routes/api/download.js), [`routes/api/files.js`](routes/api/files.js), [`utils/video/stream.js`](utils/video/stream.js)

### RFC 7578

[multipart/form-data](https://www.rfc-editor.org/rfc/rfc7578.html)

- Used for: File uploads, parsed by `multer`. File names are read as UTF-8.
- Code: [`routes/api/upload.js`](routes/api/upload.js)

### RFC 9309

[Robots Exclusion Protocol](https://www.rfc-editor.org/rfc/rfc9309.html)

- Used for: `/robots.txt` with `User-agent`, `Allow` and `Disallow`.
- Code: [`utils/sitemap.js`](utils/sitemap.js)

### RateLimit headers, draft 06

[RateLimit Header Fields for HTTP](https://datatracker.ietf.org/doc/html/draft-ietf-httpapi-ratelimit-headers-06)

- Used for: `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` and `RateLimit-Policy`.
- Code: [`server.js`](server.js)
- Note: This is an old draft and not a standard. Draft 12 (November 2026) uses a different format, so wait for the final RFC.

## Security and login

### RFC 6265

[HTTP State Management Mechanism](https://www.rfc-editor.org/rfc/rfc6265.html)

- Used for: The `connect.sid` session cookie with `Path`, `Expires`, `HttpOnly`, and `Secure` in production.
- Code: [`server.js`](server.js)

### RFC 6265bis, draft 22

[Cookies: HTTP State Management Mechanism](https://datatracker.ietf.org/doc/draft-ietf-httpbis-rfc6265bis/)

- Used for: The `SameSite=Lax` attribute, which RFC 6265 does not have.
- Code: [`server.js`](server.js)
- Note: Approved and in the RFC Editor queue, so it has no RFC number yet.

### RFC 6797

[HTTP Strict Transport Security (HSTS)](https://www.rfc-editor.org/rfc/rfc6797.html)

- Used for: `Strict-Transport-Security` for one year with `includeSubDomains`, only sent over HTTPS as the RFC requires.
- Code: [`server.js`](server.js)

### RFC 7034

[X-Frame-Options](https://www.rfc-editor.org/rfc/rfc7034.html)

- Used for: `X-Frame-Options: SAMEORIGIN` on every response.
- Code: [`server.js`](server.js)

### RFC 6749

[OAuth 2.0 Authorization Framework](https://www.rfc-editor.org/rfc/rfc6749.html)

- Used for: GitHub and Discord logins with the authorization code grant. The `state` works once, expires after 5 minutes and is tied to the session.
- Code: [`utils/passport.js`](utils/passport.js), [`utils/authUtils.js`](utils/authUtils.js), [`routes/api/auth/provider.js`](routes/api/auth/provider.js)

### RFC 7636

[Proof Key for Code Exchange (PKCE)](https://www.rfc-editor.org/rfc/rfc7636.html)

- Used for: The `S256` challenge on both OAuth logins.
- Code: [`utils/passport.js`](utils/passport.js), [`utils/authUtils.js`](utils/authUtils.js)

### RFC 6750

[OAuth 2.0 Bearer Token Usage](https://www.rfc-editor.org/rfc/rfc6750.html)

- Used for: Only as a client, the access token is sent this way when the profile is read from GitHub or Discord.
- Code: [`utils/passport.js`](utils/passport.js)
- Gap: The API does not accept bearer tokens itself. That is planned in `todo.md`.

### RFC 2104

[HMAC: Keyed-Hashing for Message Authentication](https://www.rfc-editor.org/rfc/rfc2104.html)

- Used for: The session cookie is signed with HMAC-SHA-256 by `express-session`.
- Code: [`server.js`](server.js)

### FIPS 180-4

[Secure Hash Standard](https://csrc.nist.gov/pubs/fips/180-4/upd1/final)

- Used for: SHA-256 for ETags, the cookie signature and the PKCE challenge. File hashes can use SHA-1, SHA-256 or SHA-512 (`HASH_ALGORITHM`).
- Code: [`utils/preconditions.js`](utils/preconditions.js), [`utils/file/mimeAndHash.js`](utils/file/mimeAndHash.js)

### RFC 1321

[The MD5 Message-Digest Algorithm](https://www.rfc-editor.org/rfc/rfc1321.html)

- Used for: File hashes when `HASH_ALGORITHM=md5`.
- Code: [`utils/file/mimeAndHash.js`](utils/file/mimeAndHash.js), [`.env.example`](.env.example)
- Note: MD5 is broken for security. Only use it to spot duplicate or damaged files.

### bcrypt

[A Future-Adaptable Password Scheme](https://www.usenix.org/legacy/event/usenix99/provos.html)

- Used for: Password hashes with a cost of 10. This is a published paper, not a formal standard.
- Code: [`routes/api/auth/register.js`](routes/api/auth/register.js), [`routes/api/auth/login.js`](routes/api/auth/login.js), [`utils/passport.js`](utils/passport.js)

### Fetch

[Fetch Standard](https://fetch.spec.whatwg.org/)

- Used for: CORS with preflight caching, the `Origin` header, `X-Content-Type-Options: nosniff` and `Cross-Origin-Resource-Policy`.
- Code: [`server.js`](server.js), [`utils/urlUtils.js`](utils/urlUtils.js), [`utils/csrf.js`](utils/csrf.js), [`utils/file/send.js`](utils/file/send.js)
- Gap: `Access-Control-Expose-Headers` is not sent, so other sites cannot read `Link`, `ETag`, `RateLimit-*` or the paging headers.

### HTML

[HTML Standard](https://html.spec.whatwg.org/multipage/)

- Used for: `Cross-Origin-Opener-Policy`, `Origin-Agent-Cluster`, and the sandbox flags used by the file CSP. Converted `.docx` files are sent as HTML.
- Code: [`server.js`](server.js), [`utils/file/send.js`](utils/file/send.js), [`routes/api/files.js`](routes/api/files.js)

### CSP Level 3

[Content Security Policy Level 3](https://www.w3.org/TR/CSP3/)

- Used for: Stored HTML, XML and SVG files, and converted `.docx` files, are sent with a policy that blocks scripts. The site pages and API docs only run their own scripts, plus Turnstile and Umami when those are on.
- Code: [`utils/pagePolicy.js`](utils/pagePolicy.js), [`utils/file/send.js`](utils/file/send.js), [`routes/api/files.js`](routes/api/files.js), [`server.js`](server.js)
- Gap: The pages still allow inline styles (`'unsafe-inline'` in `style-src`).

### Referrer Policy

[Referrer Policy](https://www.w3.org/TR/referrer-policy/)

- Used for: `Referrer-Policy: same-origin` on every response.
- Code: [`server.js`](server.js)

### Fetch Metadata

[Fetch Metadata Request Headers](https://www.w3.org/TR/fetch-metadata/)

- Used for: `Sec-Fetch-Site` is checked to block cross-site requests that change data.
- Code: [`utils/csrf.js`](utils/csrf.js)

## Data formats

### RFC 8259

[The JavaScript Object Notation (JSON) Data Interchange Format](https://www.rfc-editor.org/rfc/rfc8259.html)

- Used for: Request and response bodies, sidecar files and `cron.json`. The same format is published as [ECMA-404](https://ecma-international.org/publications-and-standards/standards/ecma-404/).
- Code: [`server.js`](server.js), [`utils/resUtils.js`](utils/resUtils.js), [`utils/file/sidecar.js`](utils/file/sidecar.js)

### RFC 3629

[UTF-8, a transformation format of ISO 10646](https://www.rfc-editor.org/rfc/rfc3629.html)

- Used for: All text the API creates.
- Code: [`server.js`](server.js), [`utils/file/send.js`](utils/file/send.js)
- Gap: Stored text files are always labelled `utf-8`, even when they use another encoding.

### RFC 4648

[Base16, Base32, and Base64 Data Encodings](https://www.rfc-editor.org/rfc/rfc4648.html)

- Used for: Base64url for ETags and hex for file hashes and the OAuth `state`.
- Code: [`utils/preconditions.js`](utils/preconditions.js), [`utils/file/mimeAndHash.js`](utils/file/mimeAndHash.js), [`utils/authUtils.js`](utils/authUtils.js)

### RFC 9562

[Universally Unique IDentifiers (UUIDs)](https://www.rfc-editor.org/rfc/rfc9562.html)

- Used for: Version 4 ids for users, sessions, files, directories, pools and announcements.
- Code: [`utils/file/upsert.js`](utils/file/upsert.js), [`routes/api/pool.js`](routes/api/pool.js), [`utils/passport.js`](utils/passport.js)

### ISO 8601-1:2019

[Date and time, Part 1: Basic rules](https://www.iso.org/standard/70907.html)

- Used for: Every date in a response, like `2026-12-25T05:54:12.000Z`, and the log timestamps.
- Code: [`openapi.yaml`](openapi.yaml), [`utils/logHandler.js`](utils/logHandler.js), [`utils/stats/snapshot.js`](utils/stats/snapshot.js)

### RFC 3339

[Date and Time on the Internet: Timestamps](https://www.rfc-editor.org/rfc/rfc3339.html)

- Used for: The stricter form of ISO 8601 behind `format: date-time` in the API spec.
- Code: [`openapi.yaml`](openapi.yaml)

### RFC 3986

[Uniform Resource Identifier (URI): Generic Syntax](https://www.rfc-editor.org/rfc/rfc3986.html)

- Used for: Percent-encoded file paths, and the relative references in `Link` and `Location`.
- Code: [`utils/pathUtils.js`](utils/pathUtils.js), [`utils/file/listingResponse.js`](utils/file/listingResponse.js)

### URL

[URL Standard](https://url.spec.whatwg.org/)

- Used for: Building and checking URLs and origins with `URL` and `URLSearchParams`, and `application/x-www-form-urlencoded` bodies.
- Code: [`utils/urlUtils.js`](utils/urlUtils.js), [`utils/csrf.js`](utils/csrf.js), [`server.js`](server.js)

### RFC 2397

[The "data" URL scheme](https://www.rfc-editor.org/rfc/rfc2397.html)

- Used for: Images inside converted `.docx` files.
- Code: [`routes/api/files.js`](routes/api/files.js)

### RFC 5321

[Simple Mail Transfer Protocol](https://www.rfc-editor.org/rfc/rfc5321.html)

- Used for: Only the address format and length limits, checked by `validator.isEmail`. The API sends no mail.
- Code: [`routes/api/auth/register.js`](routes/api/auth/register.js), [`routes/api/auth/login.js`](routes/api/auth/login.js)
- Gap: `validator` accepts common addresses only, not everything the RFC allows.

### UAX #15

[Unicode Normalization Forms](https://www.unicode.org/reports/tr15/)

- Used for: Names are normalized to NFC before they are matched against the excluded lists.
- Code: [`utils/file/listing.js`](utils/file/listing.js)

### ECMA-262

[ECMAScript Language Specification](https://ecma-international.org/publications-and-standards/standards/ecma-262/)

- Used for: The language the API is written in.
- Code: [`package.json`](package.json)

### ECMA-402

[ECMAScript Internationalization API](https://ecma-international.org/publications-and-standards/standards/ecma-402/)

- Used for: Natural sorting of file names, so `2.png` comes before `10.png`.
- Code: [`utils/file/listing.js`](utils/file/listing.js)

### XML 1.0

[Extensible Markup Language 1.0 (Fifth Edition)](https://www.w3.org/TR/xml/)

- Used for: The sitemap, with escaped URLs.
- Code: [`utils/sitemap.js`](utils/sitemap.js)

### Sitemaps 0.9

[Sitemaps XML format](https://www.sitemaps.org/protocol.html)

- Used for: `/sitemap.xml` and the `Sitemap` line in `robots.txt`.
- Code: [`utils/sitemap.js`](utils/sitemap.js)

### xxHash64

[xxHash fast digest algorithm](https://github.com/Cyan4973/xxHash/blob/dev/doc/xxhash_spec.md)

- Used for: Picks the default color of a user from their id. Not used for security.
- Code: [`utils/colorUtils.js`](utils/colorUtils.js)

## API description and tooling

### OpenAPI 3.0.3

[OpenAPI Specification](https://spec.openapis.org/oas/v3.0.3.html)

- Used for: Describes the API, checks requests and powers `/docs/`.
- Code: [`openapi.yaml`](openapi.yaml), [`server.js`](server.js)
- Gap: Responses are not checked, and paths documented with a trailing slash are not checked without it.

### JSON Schema, Wright draft 00

[JSON Schema: A Media Type for Describing JSON Documents](https://datatracker.ietf.org/doc/html/draft-wright-json-schema-00)

- Used for: The version OpenAPI 3.0 bases its `schema` objects on.
- Code: [`openapi.yaml`](openapi.yaml)
- Note: An expired draft, but it is the one OpenAPI 3.0.3 names.

### YAML 1.2

[YAML Ain't Markup Language 1.2.2](https://yaml.org/spec/1.2.2/)

- Used for: The API spec file, read with `js-yaml`.
- Code: [`openapi.yaml`](openapi.yaml), [`server.js`](server.js)

### SemVer 2.0.0

[Semantic Versioning](https://semver.org/spec/v2.0.0.html)

- Used for: The version in `package.json`, which `GET /api/` and the API docs show.
- Code: [`package.json`](package.json), [`routes/api/index.js`](routes/api/index.js)

### SPDX License List

[SPDX license identifiers](https://spdx.org/licenses/)

- Used for: The `MIT` id in `package.json`, also returned by `GET /api/`.
- Code: [`package.json`](package.json), [`routes/api/index.js`](routes/api/index.js)

### POSIX crontab

[IEEE Std 1003.1-2024, crontab](https://pubs.opengroup.org/onlinepubs/9799919799/utilities/crontab.html)

- Used for: The five-field schedules in `cron.json`, run by `node-cron`.
- Code: [`cron.json`](cron.json), [`utils/cron.js`](utils/cron.js)

## Compression

### RFC 1950

[ZLIB Compressed Data Format](https://www.rfc-editor.org/rfc/rfc1950.html)

- Used for: The wrapper around `Content-Encoding: deflate` request bodies.
- Code: [`server.js`](server.js)

### RFC 1951

[DEFLATE Compressed Data Format](https://www.rfc-editor.org/rfc/rfc1951.html)

- Used for: The compression inside both `deflate` and `gzip` request bodies.
- Code: [`server.js`](server.js)

### RFC 1952

[GZIP file format](https://www.rfc-editor.org/rfc/rfc1952.html)

- Used for: Request bodies sent with `Content-Encoding: gzip`.
- Code: [`server.js`](server.js)

### RFC 7932

[Brotli Compressed Data Format](https://www.rfc-editor.org/rfc/rfc7932.html)

- Used for: Request bodies sent with `Content-Encoding: br`.
- Code: [`server.js`](server.js)

### RFC 8878

[Zstandard Compression](https://www.rfc-editor.org/rfc/rfc8878.html)

- Used for: Request bodies sent with `Content-Encoding: zstd`.
- Code: [`server.js`](server.js)

## IP addresses

### RFC 4291

[IP Version 6 Addressing Architecture](https://www.rfc-editor.org/rfc/rfc4291.html)

- Used for: IPv4-mapped addresses like `::ffff:127.0.0.1` are stored as IPv4. Loopback and link-local proxies are trusted.
- Code: [`utils/requestUtils.js`](utils/requestUtils.js), [`server.js`](server.js)

### RFC 5952

[IPv6 Address Text Representation](https://www.rfc-editor.org/rfc/rfc5952.html)

- Used for: IPv6 addresses are saved in the short lowercase form.
- Code: [`utils/requestUtils.js`](utils/requestUtils.js)

### RFC 1918

[Address Allocation for Private Internets](https://www.rfc-editor.org/rfc/rfc1918.html)

- Used for: Private IPv4 ranges are trusted as proxies.
- Code: [`server.js`](server.js)

### RFC 4193

[Unique Local IPv6 Unicast Addresses](https://www.rfc-editor.org/rfc/rfc4193.html)

- Used for: Private IPv6 ranges are trusted as proxies.
- Code: [`server.js`](server.js)

### RFC 3927

[IPv4 Link-Local Addresses](https://www.rfc-editor.org/rfc/rfc3927.html)

- Used for: `169.254.0.0/16` is trusted as a proxy.
- Code: [`server.js`](server.js)

## Media types

### RFC 6838

[Media Type Specifications and Registration Procedures](https://www.rfc-editor.org/rfc/rfc6838.html)

- Used for: Unregistered names are replaced with the registered ones, for example `audio/x-m4a` becomes `audio/mp4`.
- Code: [`utils/file/mimeAndHash.js`](utils/file/mimeAndHash.js)
- Gap: `?convert=mkv` is sent as `video/x-matroska` and `?convert=flac` as `audio/x-flac`. The registered names are `video/matroska` and `audio/flac`.

### RFC 2046

[MIME Part Two: Media Types](https://www.rfc-editor.org/rfc/rfc2046.html)

- Used for: `application/octet-stream` for files with an unknown type.
- Code: [`utils/file/send.js`](utils/file/send.js), [`routes/api/download.js`](routes/api/download.js)

### RFC 6839

[Additional Media Type Structured Syntax Suffixes](https://www.rfc-editor.org/rfc/rfc6839.html)

- Used for: The `+json` suffix in `application/problem+json`.
- Code: [`utils/resUtils.js`](utils/resUtils.js)

### RFC 7303

[XML Media Types](https://www.rfc-editor.org/rfc/rfc7303.html)

- Used for: `application/xml` for the sitemap, and the `+xml` suffix used to find files that can run scripts.
- Code: [`server.js`](server.js), [`utils/file/send.js`](utils/file/send.js)

### RFC 9512

[YAML Media Type](https://www.rfc-editor.org/rfc/rfc9512.html)

- Used for: `application/yaml` for YAML files instead of `text/yaml`.
- Code: [`utils/file/mimeAndHash.js`](utils/file/mimeAndHash.js)

### RFC 4337

[MIME Type Registration for MPEG-4](https://www.rfc-editor.org/rfc/rfc4337.html)

- Used for: `video/mp4` and `audio/mp4`.
- Code: [`utils/file/mimeAndHash.js`](utils/file/mimeAndHash.js)

### RFC 3003

[The audio/mpeg Media Type](https://www.rfc-editor.org/rfc/rfc3003.html)

- Used for: `audio/mpeg` for MP3.
- Code: [`utils/file/mimeAndHash.js`](utils/file/mimeAndHash.js)

### RFC 5334

[Ogg Media Types](https://www.rfc-editor.org/rfc/rfc5334.html)

- Used for: `audio/ogg` for Vorbis and Opus.
- Code: [`utils/file/mimeAndHash.js`](utils/file/mimeAndHash.js)

## Images and documents

### JPEG (ISO/IEC 10918-1)

[Digital compression and coding of continuous-tone still images](https://www.iso.org/standard/18902.html)

- Used for: Read, resized and saved. The same text is free as [ITU-T T.81](https://www.itu.int/rec/T-REC-T.81).
- Code: [`utils/image/metadata.js`](utils/image/metadata.js), [`utils/image/resize.js`](utils/image/resize.js)

### PNG

[Portable Network Graphics (Third Edition)](https://www.w3.org/TR/png-3/)

- Used for: Read, resized and saved.
- Code: [`utils/image/metadata.js`](utils/image/metadata.js), [`utils/image/resize.js`](utils/image/resize.js)

### RFC 9649

[WebP Image Format](https://www.rfc-editor.org/rfc/rfc9649.html)

- Used for: Read, resized and saved.
- Code: [`utils/image/metadata.js`](utils/image/metadata.js), [`utils/image/resize.js`](utils/image/resize.js)

### AVIF

[AV1 Image File Format](https://aomediacodec.github.io/av1-avif/)

- Used for: Read, resized and saved.
- Code: [`utils/image/metadata.js`](utils/image/metadata.js), [`utils/image/resize.js`](utils/image/resize.js)

### GIF89a

[Graphics Interchange Format, Version 89a](https://www.w3.org/Graphics/GIF/spec-gif89a.txt)

- Used for: The output of `?gif=true` on images.
- Code: [`utils/image/convert.js`](utils/image/convert.js)

### Exif

[CIPA DC-008, Exchangeable image file format](https://www.cipa.jp/e/std/std-sec.html)

- Used for: Processed images get the file date, a copyright line and a source note.
- Code: [`utils/image/exif.js`](utils/image/exif.js)

### Office Open XML (ISO/IEC 29500-1)

[Office Open XML File Formats, Part 1](https://www.iso.org/standard/85626.html)

- Used for: `.docx` files are converted to HTML with `mammoth`. Also published as [ECMA-376](https://ecma-international.org/publications-and-standards/standards/ecma-376/).
- Code: [`routes/api/files.js`](routes/api/files.js)
- Gap: Only the text, basic formatting and images are kept.

## Video and audio

### ISO base media file format (ISO/IEC 14496-12)

[Part 12: ISO base media file format](https://www.iso.org/standard/85596.html)

- Used for: The base of MP4. Output is fragmented so it can be streamed while it converts.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### MP4 (ISO/IEC 14496-14)

[Part 14: MP4 file format](https://www.iso.org/standard/79110.html)

- Used for: `?convert=mp4`, `h264`, `h265`, `av1`, `aac` and `m4a`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### QuickTime

[QuickTime File Format](https://developer.apple.com/documentation/quicktime-file-format)

- Used for: `?convert=mov`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### RFC 9559

[Matroska Media Container Format](https://www.rfc-editor.org/rfc/rfc9559.html)

- Used for: `?convert=mkv`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)
- Gap: Sent as `video/x-matroska`, but this RFC registers `video/matroska`.

### RFC 8794

[Extensible Binary Meta Language](https://www.rfc-editor.org/rfc/rfc8794.html)

- Used for: The binary format under Matroska and WebM.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### WebM

[WebM Container Guidelines](https://www.webmproject.org/docs/container/)

- Used for: `?convert=webm`, `vp8` and `vp9`. `video/webm` is common but not in the IANA registry.
- Code: [`utils/video/convert.js`](utils/video/convert.js)
- Gap: With no audio codec in the request the original audio is copied, but WebM only takes Opus and Vorbis. A video with AAC audio gives a broken file, while `?convert=webm,opus` works.

### RFC 3533

[The Ogg Encapsulation Format](https://www.rfc-editor.org/rfc/rfc3533.html)

- Used for: `?convert=ogg`, `vorbis` and `opus`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### RFC 7845

[Ogg Encapsulation for the Opus Audio Codec](https://www.rfc-editor.org/rfc/rfc7845.html)

- Used for: `?convert=opus`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### H.264

[Advanced video coding](https://www.itu.int/rec/T-REC-H.264)

- Used for: `?convert=h264`, and the default for MP4, MOV and MKV. Also published as ISO/IEC 14496-10.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### H.265

[High efficiency video coding](https://www.itu.int/rec/T-REC-H.265)

- Used for: `?convert=h265`. Also published as ISO/IEC 23008-2.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### RFC 6386

[VP8 Data Format and Decoding Guide](https://www.rfc-editor.org/rfc/rfc6386.html)

- Used for: `?convert=vp8`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### VP9

[VP9 Bitstream and Decoding Process](https://www.webmproject.org/vp9/)

- Used for: `?convert=vp9`, and the default for WebM.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### AV1

[AV1 Bitstream and Decoding Process](https://aomediacodec.github.io/av1-spec/)

- Used for: `?convert=av1`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### AV1 in MP4

[AV1 Codec ISO Media File Format Binding](https://aomediacodec.github.io/av1-isobmff/)

- Used for: How `?convert=av1` stores AV1 inside MP4.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### AAC (ISO/IEC 14496-3)

[Part 3: Audio](https://www.iso.org/standard/76383.html)

- Used for: `?convert=aac` and `m4a`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### MP3 (ISO/IEC 11172-3)

[MPEG-1 Part 3: Audio](https://www.iso.org/standard/22412.html)

- Used for: `?convert=mp3`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### RFC 6716

[Definition of the Opus Audio Codec](https://www.rfc-editor.org/rfc/rfc6716.html)

- Used for: `?convert=opus`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### Vorbis

[Vorbis I specification](https://xiph.org/vorbis/doc/Vorbis_I_spec.html)

- Used for: `?convert=vorbis` and `ogg`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)

### RFC 9639

[Free Lossless Audio Codec (FLAC)](https://www.rfc-editor.org/rfc/rfc9639.html)

- Used for: `?convert=flac`.
- Code: [`utils/video/convert.js`](utils/video/convert.js)
- Gap: Sent as `audio/x-flac`, but this RFC registers `audio/flac`.

## Not counted

- **Registries**: names and codes come from the IANA lists of [media types](https://www.iana.org/assignments/media-types/media-types.xhtml), [HTTP status codes](https://www.iana.org/assignments/http-status-codes/http-status-codes.xhtml) and [HTTP authentication schemes](https://www.iana.org/assignments/http-authschemes/http-authschemes.xhtml).
- **Headers without a standard**: `X-Forwarded-*`, `X-Total-Count`, `X-Page-Count`, `X-Has-More`, `X-DNS-Prefetch-Control`, `X-Download-Options`, `X-Permitted-Cross-Domain-Policies` and `X-XSS-Protection`.
- **Other file formats**: formats the API never creates, like AVI, WAV and SVG.
- **Unused code**: TIFF output in `utils/image/convert.js`, which no route can reach.
- **Planned**: accepting bearer tokens (RFC 6750) and JWTs (RFC 7519, RFC 8725). See `todo.md`.
- **Not fully tested**: accessible pages (WCAG 2.2, ISO/IEC 40500). They pass an automated A and AA scan and a keyboard test, but no screen reader was used.
