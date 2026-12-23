const router = require('express').Router()
const path = require('path')
const contentDisposition = require('content-disposition')
const { requireRole } = require('../../utils/authUtils')
const fs = require('fs').promises
const log = require('../../utils/logHandler')
const sendResponse = require('../../utils/resUtils')
const {
  BASE_DIR,
  MAX_SCALE,
  PAGINATION_LIMIT,
  TRANSCODE_VIDEO,
  TRANSCODE_AUDIO,
} = /** @type {any} */ (require('../../config'))
const {
  isExcluded,
  sortContents,
  parseSortQuery,
  formatListingEntry,
  mapWithConcurrency,
} = require('../../utils/file/listing.js')
const {
  isDocFile,
  isImageFile,
  isVideoFile,
  isAudioFile,
  isSwfFile,
  isValidQuality,
  isValidKernel,
} = require('../../utils/file/typeGuards.js')
const { isAllowedFilesystemEntry } = require('../../utils/file/accessPolicy.js')
const { getTranscodeOptions } = require('../../utils/video/convert.js')
const { streamTranscodedMedia } = require('../../utils/video/stream.js')
const {
  maybeUpsertAccessed,
  deleteEntry,
} = require('../../utils/file/upsert.js')
const { batchFetchFileMetadata } = require('../../utils/file/metadataCache.js')
const {
  getCachedPaginationResult,
  setCachedPaginationResult,
} = require('../../utils/file/paginationCache.js')
const {
  parseCacheQuery,
  listingETag,
  setPaginationHeaders,
  getPaginatedDirectoryContents,
} = require('../../utils/file/listingResponse.js')
const {
  safePath,
  validateRequestParams,
  toForwardSlash,
} = require('../../utils/pathUtils')
const { resizeImage } = require('../../utils/image/resize.js')
const { convertImage } = require('../../utils/image/convert.js')
const { applyMetadata } = require('../../utils/image/metadata.js')
const { cacheControl } = require('../../utils/cacheControl')
const { getRequestOrigin } = require('../../utils/urlUtils')
const { checkETag } = require('../../utils/etag')
const { getFileMime } = require('../../utils/file/mimeAndHash')
const { sendStoredFile, sendImageStream } = require('../../utils/file/send')

router.get(
  '/',
  cacheControl('privateShort'),
  requireRole('user'),
  async (req, res) => {
    if (!req.user) {
      return sendResponse(res, 401)
    }
    const cacheMode = parseCacheQuery(req.query.cache)
    if (!cacheMode.isValid) {
      return sendResponse(res, 400, 'Invalid cache parameter')
    }
    try {
      const normalizedDir = path.resolve(BASE_DIR)
      const { sortBy, direction } = parseSortQuery(req.query)
      const limitRaw = parseInt(
        typeof req.query.limit === 'string' ? req.query.limit : '',
        10
      )
      /** @type {boolean} */
      const hasPagination = !isNaN(limitRaw) && limitRaw > 0
      /** @type {number | 0} */
      const limit = hasPagination ? Math.min(limitRaw, PAGINATION_LIMIT) : 0
      const pageRaw = hasPagination
        ? parseInt(typeof req.query.page === 'string' ? req.query.page : '', 10)
        : 1
      const page =
        hasPagination && !isNaN(pageRaw) && pageRaw >= 1 ? pageRaw : 1
      const shouldFetchMetadata = req.query.meta === 'true'
      if (hasPagination && cacheMode.useCache) {
        const cached = await getCachedPaginationResult(
          normalizedDir,
          page,
          limit,
          sortBy,
          direction,
          shouldFetchMetadata,
          await getRequestOrigin(req)
        )
        if (cached) {
          log.debug('Returning cached pagination result for root directory')
          setPaginationHeaders(res, cached.totalCount || 0, page, limit)
          if (checkETag(req, res, listingETag(cached.items))) return
          return sendResponse(res, 200).json(cached.items)
        }
      }
      const stats = await fs.stat(normalizedDir)
      if (!stats.isDirectory()) {
        log.debug(normalizedDir, 'is not a directory')
        return sendResponse(res, 500)
      }
      if (hasPagination) {
        const { items, totalCount } = await getPaginatedDirectoryContents(
          normalizedDir,
          normalizedDir,
          normalizedDir,
          req,
          sortBy,
          direction,
          page,
          limit,
          false,
          cacheMode.useCache
        )
        log.debug(`Found ${totalCount} entries in root directory`)
        setPaginationHeaders(res, totalCount, page, limit)
        if (cacheMode.useCache) {
          await setCachedPaginationResult(
            normalizedDir,
            page,
            limit,
            sortBy,
            direction,
            shouldFetchMetadata,
            await getRequestOrigin(req),
            items,
            totalCount
          )
        }
        if (checkETag(req, res, listingETag(items))) return
        return sendResponse(res, 200).json(items)
      }
      let entries = []
      try {
        entries = await fs.readdir(normalizedDir, { withFileTypes: true })
        log.debug(`Found ${entries.length} entries in root directory`)
      } catch (error) {
        log.error('Failed to read root directory:', error)
        return sendResponse(res, 500)
      }
      const allFileRelativePaths = entries
        .filter((entry) => entry.isFile())
        .map((entry) => entry.name)
      let metadataMap = {}
      if (allFileRelativePaths.length > 0) {
        metadataMap = await batchFetchFileMetadata(allFileRelativePaths, {
          useCache: cacheMode.useCache,
        })
      }
      const results = await mapWithConcurrency(
        entries,
        (entry) =>
          formatListingEntry(
            entry,
            normalizedDir,
            normalizedDir,
            req,
            false,
            metadataMap
          ),
        8
      )
      const filteredResults = results.filter(Boolean)
      const sortedFiltered = sortContents(filteredResults, sortBy, direction)
      const responseData = sortedFiltered
      if (checkETag(req, res, listingETag(responseData))) return
      return sendResponse(res, 200).json(responseData)
    } catch (error) {
      log.error('Error in root directory listing:', error)
      return sendResponse(res, 500)
    }
  }
)

router.get(
  [
    '/:collection',
    '/:collection/:author/*splat',
    '/:collection/:author',
    '/:collection/*splat',
  ],
  cacheControl('privateShort'),
  async (req, res) => {
    const cacheMode = parseCacheQuery(req.query.cache)
    if (!cacheMode.isValid) {
      return sendResponse(res, 400, 'Invalid cache parameter')
    }
    const validatedParams = validateRequestParams(req.params)
    if (!validatedParams.isValid) {
      log.debug('Invalid path parameters provided:', req.params)
      return sendResponse(res, 400, 'Invalid path parameters')
    }
    const { collection, author, splat } = validatedParams
    const resolvedBaseDir = path.resolve(BASE_DIR)
    // express already decodes route params
    const pathComponents = [collection, author, splat].filter(Boolean)
    let realPath = safePath(resolvedBaseDir, ...pathComponents)
    if (!realPath) {
      log.debug(
        'Path construction resulted in unsafe path for components:',
        pathComponents
      )
      return sendResponse(res, 400, 'Invalid path parameters')
    }
    const relativePath = toForwardSlash(
      path.relative(resolvedBaseDir, realPath)
    )
    if (await isExcluded(relativePath)) {
      log.warn('Excluded path requested:', relativePath)
      return sendResponse(res, 403, 'Access to this resource is forbidden')
    }
    try {
      await fs.access(realPath)
    } catch {
      log.warn(`Path not on filesystem, cleaning up DB record: ${relativePath}`)
      try {
        await deleteEntry(realPath)
      } catch (cleanupError) {
        log.error('Failed to clean up stale DB entry:', cleanupError)
      }
      return sendResponse(res, 404, 'File or directory not found')
    }
    try {
      const isAllowed = await isAllowedFilesystemEntry(
        realPath,
        resolvedBaseDir
      )
      if (!isAllowed) {
        log.warn('Filesystem access denied:', relativePath)
        return sendResponse(res, 403, 'Access to this resource is forbidden')
      }
    } catch (error) {
      log.error('Failed to validate filesystem access:', error)
      return sendResponse(res, 500, 'Failed to validate filesystem access')
    }
    const stats = await fs.stat(realPath)
    if (stats.isDirectory()) {
      if (!req.user) {
        return sendResponse(res, 401, 'Unauthorized')
      }
      const { sortBy, direction } = parseSortQuery(req.query)
      const limitRawDir = parseInt(
        typeof req.query.limit === 'string' ? req.query.limit : '',
        10
      )
      const hasPagination = !isNaN(limitRawDir) && limitRawDir > 0
      const limit = hasPagination
        ? Math.min(limitRawDir, PAGINATION_LIMIT)
        : PAGINATION_LIMIT
      const pageRaw = hasPagination
        ? parseInt(typeof req.query.page === 'string' ? req.query.page : '', 10)
        : 1
      const page =
        hasPagination && !isNaN(pageRaw) && pageRaw >= 1 ? pageRaw : 1
      const shouldFetchMetadata = req.query.includeMetadata === 'true'
      if (hasPagination && cacheMode.useCache) {
        const cached = await getCachedPaginationResult(
          realPath,
          page,
          limit,
          sortBy,
          direction,
          shouldFetchMetadata,
          await getRequestOrigin(req)
        )
        if (cached) {
          log.debug(
            'Returning cached pagination result for directory:',
            relativePath
          )
          setPaginationHeaders(res, cached.totalCount || 0, page, limit)
          if (checkETag(req, res, listingETag(cached.items))) return
          return sendResponse(res, 200).json(cached.items)
        }
      }
      if (hasPagination) {
        const { items, totalCount } = await getPaginatedDirectoryContents(
          realPath,
          realPath,
          resolvedBaseDir,
          req,
          sortBy,
          direction,
          page,
          limit,
          true,
          cacheMode.useCache
        )
        log.debug(`Found ${totalCount} entries in directory`)
        setPaginationHeaders(res, totalCount, page, limit)
        if (cacheMode.useCache) {
          await setCachedPaginationResult(
            realPath,
            page,
            limit,
            sortBy,
            direction,
            shouldFetchMetadata,
            await getRequestOrigin(req),
            items,
            totalCount
          )
        }
        if (checkETag(req, res, listingETag(items))) return
        return sendResponse(res, 200).json(items)
      }
      let entries = []
      try {
        entries = await fs.readdir(realPath, { withFileTypes: true })
        log.debug(`Found ${entries.length} entries in directory`)
      } catch (error) {
        log.error(error)
        return sendResponse(res, 500)
      }
      const allFileRelativePaths = entries
        .filter((entry) => entry.isFile())
        .map((entry) => {
          const entryRelPath = toForwardSlash(
            path.relative(resolvedBaseDir, path.join(realPath, entry.name))
          )
          return entryRelPath
        })
      let metadataMap = {}
      if (allFileRelativePaths.length > 0) {
        metadataMap = await batchFetchFileMetadata(allFileRelativePaths, {
          useCache: cacheMode.useCache,
        })
      }
      const formattedContents = await mapWithConcurrency(
        entries,
        (entry) =>
          formatListingEntry(
            entry,
            realPath,
            resolvedBaseDir,
            req,
            true,
            metadataMap
          ),
        8
      )
      const validContents = formattedContents.filter(Boolean)
      const sorted = sortContents(validContents, sortBy, direction)
      if (checkETag(req, res, listingETag(sorted))) return
      return sendResponse(res, 200).json(sorted)
    } else {
      if (isImageFile(realPath) === true) {
        try {
          const gifParam = req.query.gif
          let shouldConvertToGif = false
          if (gifParam !== undefined) {
            if (typeof gifParam !== 'string') {
              log.debug('Invalid gif parameter type provided:', typeof gifParam)
              return sendResponse(res, 400, 'Invalid gif parameter')
            }
            const normalizedGifParam = gifParam.trim().toLowerCase()
            if (normalizedGifParam === 'true') {
              shouldConvertToGif = true
            } else if (normalizedGifParam === 'false') {
              shouldConvertToGif = false
            } else {
              log.debug('Invalid gif parameter value provided:', gifParam)
              return sendResponse(res, 400, 'Invalid gif parameter')
            }
          }
          const qualityParam =
            typeof req.query.quality === 'number' ||
            typeof req.query.quality === 'string'
              ? req.query.quality
              : typeof req.query.q === 'number' ||
                  typeof req.query.q === 'string'
                ? req.query.q
                : undefined
          const quality =
            qualityParam === undefined ? undefined : Number(qualityParam)
          if (quality !== undefined && !isValidQuality(quality)) {
            log.debug('Invalid quality parameter provided:', qualityParam)
            return sendResponse(res, 400, 'Invalid quality parameter')
          }
          const kernelParam = req.query.kernel
          const kernel =
            typeof kernelParam === 'string' && isValidKernel(kernelParam)
              ? /** @type {keyof import('sharp').KernelEnum} */ (
                  kernelParam.toLowerCase()
                )
              : undefined
          const scaleParam =
            typeof req.query.scale === 'number' ||
            typeof req.query.scale === 'string'
              ? req.query.scale
              : typeof req.query.x === 'number' ||
                  typeof req.query.x === 'string'
                ? req.query.x
                : undefined
          const scale =
            scaleParam === undefined || scaleParam === ''
              ? NaN
              : Number(scaleParam)
          // openapi checks types and names, but not negative or infinite scales
          if (!kernel && kernelParam) {
            log.debug('Invalid kernel parameter provided:', kernelParam)
            return sendResponse(res, 400, 'Invalid kernel parameter')
          }
          if (scaleParam && (!Number.isFinite(scale) || scale < 0)) {
            log.debug('Invalid scale parameter provided:', scaleParam)
            return sendResponse(res, 400, 'Invalid scale parameter')
          }
          if (Number.isFinite(MAX_SCALE) && scale > MAX_SCALE) {
            log.debug('Scale is above MAX_SCALE:', scale)
            return sendResponse(res, 400, `Scale cannot be above ${MAX_SCALE}`)
          }
          const rawParam = req.query.raw === 'true' || req.query.raw === ''
          if (rawParam && (scale || kernel || shouldConvertToGif)) {
            log.debug(
              'Raw parameter cannot be used with scale, kernel, or gif conversion'
            )
            return sendResponse.error(
              res,
              400,
              'raw cannot be used with other parameters'
            )
          }
          if (rawParam) {
            log.debug('Returning raw file without modifications')
            await maybeUpsertAccessed(realPath, false)
            return await sendStoredFile(res, realPath)
          }
          if (
            (!scale || scale === 100) &&
            !kernel &&
            !quality &&
            !shouldConvertToGif
          ) {
            await maybeUpsertAccessed(realPath, false)
            return await sendStoredFile(res, realPath)
          }
          /** @type {import('../../utils/image/resize').ResizeInput} */
          let resizeOptions = {}
          if (shouldConvertToGif) {
            log.debug('Converting image to gif')
            const convertedTransformer = await convertImage(realPath, 'gif', {
              q: quality,
              x: scale,
              k: kernel,
            })
            if (!convertedTransformer) {
              log.debug('Failure converting image to gif')
              return sendResponse(res, 500, 'Failed to convert image to gif')
            }
            const filename =
              path.basename(realPath, path.extname(realPath)) + '.gif'
            res.type('image/gif')
            res.set({
              'Content-Disposition': contentDisposition.create(filename, {
                type: 'inline',
              }),
              'Cache-Control': 'no-cache',
              'X-Content-Type-Options': 'nosniff',
            })
            await maybeUpsertAccessed(realPath, false)
            return sendImageStream(
              res,
              convertedTransformer,
              'Failed to convert image to gif'
            )
          }
          const mimeType =
            (await getFileMime(realPath)) || 'application/octet-stream'
          if (scale) resizeOptions.scale = scale
          if (kernel)
            resizeOptions.kernel =
              /** @type {keyof import('sharp').KernelEnum} */ (kernel)
          if (quality) resizeOptions.quality = quality
          if (!isNaN(scale) && scale > 0 && scale !== 100) {
            log.debug('Resizing image with scale:', scale)
          }
          if (scale) {
            const transformer = await resizeImage(realPath, resizeOptions)
            if (transformer === undefined) {
              log.debug(
                'No resizing needed, applying metadata to original file'
              )
              const metadataTransformer = await applyMetadata(realPath, quality)
              if (metadataTransformer) {
                res.type(mimeType)
                await maybeUpsertAccessed(realPath, false)
                return sendImageStream(
                  res,
                  metadataTransformer,
                  'Failed to process image'
                )
              } else {
                await maybeUpsertAccessed(realPath, false)
                return await sendStoredFile(res, realPath)
              }
            }
            if (transformer) {
              res.type(mimeType)
              await maybeUpsertAccessed(realPath, false)
              return sendImageStream(res, transformer, 'Failed to resize image')
            }
            if (transformer === null) {
              log.debug('Failure resizing image')
              return sendResponse(res, 500, 'Failed to resize image')
            }
          } else {
            log.debug('No scale parameter, applying metadata to original file')
            const metadataTransformer = await applyMetadata(realPath, quality)
            if (metadataTransformer) {
              res.type(mimeType)
              await maybeUpsertAccessed(realPath, false)
              return sendImageStream(
                res,
                metadataTransformer,
                'Failed to process image'
              )
            } else {
              await maybeUpsertAccessed(realPath, false)
              return await sendStoredFile(res, realPath)
            }
          }
        } catch (/** @type {any} */ error) {
          if (error?.status === 400) {
            return sendResponse(res, 400, error.message)
          }
          log.error(error)
          return sendResponse(res, 500)
        }
      }
      if (isVideoFile(realPath) || isAudioFile(realPath)) {
        const convertParam =
          typeof req.query.convert === 'string' ? req.query.convert : undefined
        const transcodeOptions = getTranscodeOptions(
          convertParam,
          isVideoFile(realPath),
          isAudioFile(realPath)
        )
        if (convertParam && !transcodeOptions) {
          return sendResponse(res, 400, 'Invalid convert parameter')
        }
        if (transcodeOptions) {
          if (
            (transcodeOptions.mode === 'video' ||
              transcodeOptions.mode === 'video_audio') &&
            !TRANSCODE_VIDEO
          ) {
            return sendResponse(res, 501, 'Video transcoding is disabled')
          }
          if (
            (transcodeOptions.mode === 'audio' ||
              transcodeOptions.mode === 'video_audio') &&
            !TRANSCODE_AUDIO
          ) {
            return sendResponse(res, 501, 'Audio transcoding is disabled')
          }
          await maybeUpsertAccessed(realPath, false)
          return streamTranscodedMedia(req, res, realPath, transcodeOptions)
        } else {
          log.debug('Sending ', realPath, 'without transcoding')
          await maybeUpsertAccessed(realPath, false)
          return await sendStoredFile(res, realPath)
        }
      }
      if (isDocFile(realPath)) {
        try {
          const result = await require('mammoth').convertToHtml({
            path: realPath,
          })
          await maybeUpsertAccessed(realPath, false)
          res.type('text/html; charset=utf-8')
          res.set('X-Content-Type-Options', 'nosniff')
          res.set(
            'Content-Security-Policy',
            "sandbox; default-src 'none'; img-src data:"
          )
          return res.status(200).send(result.value)
        } catch (error) {
          log.error('Error in mammoth doc conversion:', error)
          if (res.headersSent) {
            res.destroy()
            return
          }
          return sendResponse.error(res, 500, 'Error converting document')
        }
      }
      if (isSwfFile(realPath)) {
        return sendResponse(res, 501, 'SWF file handling not implemented')
      }
      try {
        await maybeUpsertAccessed(realPath, false)
        return await sendStoredFile(res, realPath)
      } catch (error) {
        log.error('Error in sending file:', error)
        return sendResponse(res, 500)
      }
    }
  }
)

module.exports = router
