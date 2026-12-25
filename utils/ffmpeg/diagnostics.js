const log = require('../logHandler')

/**
 * @param {import('child_process').ChildProcessWithoutNullStreams} ffmpegProcess
 */
function ffmpegDiagnostics(ffmpegProcess) {
  ffmpegProcess.on('error', (error) => {
    log.error('FFmpeg process error:', error)
  })
  ffmpegProcess.stderr.on('data', (data) => {
    const message = data.toString().trim()
    if (message) {
      log.debug('FFmpeg stderr:', message.slice(0, 200))
    }
  })
}

module.exports = { ffmpegDiagnostics }
