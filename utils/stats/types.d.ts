export interface FileTypeEntry {
  count: number
  size: number
}

export interface AggregationStats {
  files: number
  size: number
  lastModified: Date | null
  fileTypes: Record<string, FileTypeEntry>
  largestFileSize: number
  smallestFileSize: number | null
}

export type CollectionDetail = AggregationStats

export interface CollectionsSnapshot {
  total: number
  totalSize: number
  totalFiles: number
  totalDirectories: number
  averageFileSize: number
  largestFileSize: number
  smallestFileSize: number | null
  fileTypes: Record<string, FileTypeEntry>
  details: Record<string, CollectionDetail>
}

export interface ApiStatsSnapshot {
  version: string | undefined
  uptime: number
  memory: NodeJS.MemoryUsage & {
    formatted?: { heapUsed: number; rss: number }
  }
  timestamp: string
  node: string
}

export interface StatsSnapshot {
  api: ApiStatsSnapshot
  collections: CollectionsSnapshot
}
