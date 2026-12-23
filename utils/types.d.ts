import type { ScheduledTask } from 'node-cron'
import type { RedisClientType } from 'redis'
import type { CachePolicy } from './cacheControl'

export interface OAuthAccount {
  id?: string
  username?: string
  email?: string
  avatar?: string
}

/** The user document that passport stores on `req.user`. */
export interface AuthenticatedUser {
  uuid: string
  id: string
  username: string
  password?: string
  oauth?: Record<string, OAuthAccount | undefined>
  save: () => Promise<unknown>
}

export interface UserColorObject {
  hue?: number | null
  lightness?: number | null
  enabled?: boolean | null
}

export type ExpectedType = 'array' | 'number' | 'boolean' | 'string' | 'object'

/** One environment variable in the config schema. */
export interface SchemaEntry {
  env: string
  parse: (value: string | undefined) => unknown
  type: ExpectedType | ExpectedType[]
}

export interface CronTaskDefinition {
  name: string
  enabled?: boolean
  startup?: boolean
  manual?: boolean
  interval?: string | null
}

export interface CronConfig {
  enabled?: boolean
  tasks: CronTaskDefinition[]
}

export interface RegisteredTask {
  definition: CronTaskDefinition
  handler: Function
  timer?: ScheduledTask
  running: boolean
}

export type RedisClient = RedisClientType

export type LogLevel = 'DEBUG' | 'INFO' | 'WARN' | 'ERROR' | 'FATAL'

export interface ResponseOptions {
  cache?: CachePolicy
}

export interface ViteManifestEntry {
  file: string
  isEntry?: boolean
  src?: string
  imports?: string[]
  dynamicImports?: string[]
  css?: string[]
  assets?: string[]
}

export type ViteManifest = Record<string, ViteManifestEntry>
