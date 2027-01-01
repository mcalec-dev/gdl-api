const path = require('path')
const contentDisposition = require('content-disposition')
const log = require('../logHandler')
const sendResponse = require('../resUtils')
const { convertVideo, convertAudio, getMimeType } = require('./convert')

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {string} filePath
 * @param {import('./types').TranscodeOptions} options
 */
function streamTranscodedMedia(req, res, filePath, options) {
  const mimeType = getMimeType(options.container) || 'application/octet-stream'
  const filename = `${path.basename(filePath, path.extname(filePath))}.${options.container}`
  res.set({
    'Content-Type': mimeType,
    'Content-Disposition': contentDisposition.create(filename, {
      type: 'inline',
    }),
    'Cache-Control': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  })
  const transcode =
    options.mode === 'audio'
      ? convertAudio(
          filePath,
          options.audioCodec,
          options.container,
          options.muxer
        )
      : convertVideo(
          filePath,
          options.videoCodec,
          options.mode === 'video' ? 'copy' : options.audioCodec,
          options.container,
          options.muxer
        )
  const ffmpegProcess = transcode.process
  const stream = transcode.stream
  let aborted = false
  const cleanup = () => {
    if (aborted) return
    aborted = true
    if (ffmpegProcess && !ffmpegProcess.killed) {
      log.debug('Client disconnected, killing FFmpeg process')
      ffmpegProcess.kill('SIGKILL')
    }
  }
  const removeDisconnectListeners = () => {
    res.off('close', cleanup)
    req.off('close', cleanup)
  }
  const onStreamClose = () => {
    stream.off('error', onError)
    removeDisconnectListeners()
  }
  const onProcessClose = () => {
    removeDisconnectListeners()
  }
  /** @param {Error} error */
  const onError = (error) => {
    log.error('Error during transcoding:', error)
    if (!res.headersSent) {
      res.removeHeader('Content-Type')
      res.removeHeader('Content-Disposition')
      sendResponse(res, 500, 'Transcoding error')
    } else {
      res.destroy()
    }
  }
  res.on('close', cleanup)
  req.on('close', cleanup)
  stream.on('error', onError)
  stream.once('close', onStreamClose)
  ffmpegProcess.on('error', onError)
  ffmpegProcess.once('close', onProcessClose)
  stream.pipe(res)
}

module.exports = { streamTranscodedMedia }
