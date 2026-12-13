const path = require('path')
const log = require('../logHandler')
const sendResponse = require('../resUtils')
const { convertVideo, convertAudio, getMimeType } = require('./convert')

/**
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {string} filePath
 * @param {import('./convert').TranscodeOptions} options
 */
function streamTranscodedMedia(req, res, filePath, options) {
  const mimeType = getMimeType(options.container) || 'application/octet-stream'
  const filename = `${path.basename(filePath, path.extname(filePath))}.${options.container}`
  res.set({
    'Content-Type': mimeType,
    'Content-Disposition': `inline; filename="${filename}"`,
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
  const removeListeners = () => {
    res.off('close', cleanup)
    req.off('close', cleanup)
    stream.off('error', onError)
    stream.off('end', removeListeners)
    stream.off('close', removeListeners)
    ffmpegProcess.off('exit', removeListeners)
  }
  /** @param {Error} error */
  const onError = (error) => {
    log.error('Error during transcoding:', error)
    if (!res.headersSent) {
      sendResponse(res, 500, 'Transcoding error')
    } else {
      res.destroy()
    }
  }
  res.on('close', cleanup)
  req.on('close', cleanup)
  stream.on('error', onError)
  stream.on('end', removeListeners)
  stream.on('close', removeListeners)
  ffmpegProcess.on('exit', removeListeners)
  stream.pipe(res)
}

module.exports = { streamTranscodedMedia }
