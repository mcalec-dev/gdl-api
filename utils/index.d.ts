import 'express'
import type { OAuthState } from 'express-session'

declare global {
  namespace Express {
    interface Request {
      oauthSessionUuid?: string
      oauthState?: OAuthState
    }
  }
}

declare module 'express' {
  interface Request {
    oauthSessionUuid?: string
    oauthState?: OAuthState
  }
}

declare module 'express-session' {
  interface OAuthState {
    state: string
    provider: string
    action: 'login' | 'link'
    userId?: string
    codeVerifier: string
    expiresAt: number
  }

  interface SessionData {
    uuid?: string
    oauthState?: OAuthState
  }
}
