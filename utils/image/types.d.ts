import type { Kernel } from '../file/types'

export interface ResizeInput {
  width?: number
  height?: number
  scale?: number
  kernel?: Kernel
  quality?: number
}

/** Short option names, as used in the query string. */
export interface ConvertInput {
  q?: number
  w?: number
  h?: number
  x?: number
  k?: Kernel
}
