export interface FilePaths {
  local: string
  relative: string
  remote: string
}

export interface FileInputObject {
  uuid?: unknown
}

export interface FileUuidDocument {
  uuid?: unknown
}

export interface FileResult {
  name: string
  paths?: FilePaths | null
  size: number
  type: string
  collection: string
  author: string
  mime: string
  created: Date
  modified: Date
  hash: string
  uuid: string
}
