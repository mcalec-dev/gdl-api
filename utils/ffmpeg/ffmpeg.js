const { spawn } = require('child_process')
const config = require('../../config')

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

module.exports = { spawnFfmpeg }
