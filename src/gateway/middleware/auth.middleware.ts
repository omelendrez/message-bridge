import { Request, Response, NextFunction } from 'express'
import { config } from '../../shared/config'

/**
 * Middleware to authenticate API requests using X-API-Key header
 */
export function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Skip auth if no API key is configured (development mode)
  if (!config.security.apiKey) {
    next()
    return
  }

  const apiKey = req.headers['x-api-key']

  if (!apiKey) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing X-API-Key header'
    })
    return
  }

  if (apiKey !== config.security.apiKey) {
    res.status(401).json({
      error: 'Unauthorized',
      message: 'Invalid API key'
    })
    return
  }

  next()
}
