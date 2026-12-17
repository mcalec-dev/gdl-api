import 'express'
import 'express-session'

declare global {
  namespace Express {
    interface Request {
      oauthSessionUuid?: string
    }
  }
}

declare module 'express' {
  interface Request {
    oauthSessionUuid?: string
  }
}

declare module 'express-session' {
  interface SessionData {
    uuid?: string
  }
}
