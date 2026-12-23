import type { Dirent, Stats } from 'fs'
import type { KernelEnum } from 'sharp'

export type Kernel = keyof KernelEnum

export interface ListingCandidate {
  entry: Dirent
  details: { entryPath: string; relativePath: string; stats: Stats }
  name: string
  type: 'directory' | 'file'
  size: number | null
  modified: Date
  created: Date
  order: number
}
