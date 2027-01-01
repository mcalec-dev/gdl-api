const { spawn, spawnSync } = require('child_process')
const config = require('../../config')
const log = require('../logHandler')

function bundledFfmpeg() {
  try {
    // @ts-ignore - no types for ffmpeg-static
    return require('ffmpeg-static')
  } catch (error) {
    const { code } = /** @type {NodeJS.ErrnoException} */ (error)
    if (code !== 'MODULE_NOT_FOUND') throw error
    return 'ffmpeg'
  }
}

const ffmpeg = config.USE_SYSTEM_FFMPEG
  ? config.FFMPEG_PATH || 'ffmpeg'
  : bundledFfmpeg()

/**
 * @param {string[]} args
 * @returns {import('child_process').ChildProcessWithoutNullStreams}
 */
function spawnFfmpeg(args) {
  return /** @type {import('child_process').ChildProcessWithoutNullStreams} */ (
    /** @type {unknown} */ (
      spawn(String(ffmpeg), args, {
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    )
  )
}

/** @returns {{video: boolean, audio: boolean}} */
function getTranscodeSupport() {
  const { TRANSCODE_VIDEO: video, TRANSCODE_AUDIO: audio } = config
  if (!video && !audio) return { video, audio }
  if (spawnSync(String(ffmpeg), ['-version']).status === 0) {
    return { video, audio }
  }
  log.warn('Transcoding is on but FFmpeg could not be run:', String(ffmpeg))
  return { video: false, audio: false }
}

module.exports = { getTranscodeSupport, spawnFfmpeg }
