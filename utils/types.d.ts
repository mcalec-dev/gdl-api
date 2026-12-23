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
