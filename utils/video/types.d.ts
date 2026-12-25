import type { ChildProcessWithoutNullStreams } from 'child_process'

export type TranscodeMode = 'audio' | 'video' | 'video_audio'

interface TranscodeTarget {
  container: string
  muxer: string
  extension: string
}

export type TranscodeOptions =
  | (TranscodeTarget & { mode: 'audio'; audioCodec: string })
  | (TranscodeTarget & { mode: 'video'; videoCodec: string })
  | (TranscodeTarget & {
      mode: 'video_audio'
      videoCodec: string
      audioCodec: string
    })

export interface TranscodeStream {
  stream: NodeJS.ReadableStream
  process: ChildProcessWithoutNullStreams
}
