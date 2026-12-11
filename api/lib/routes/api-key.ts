import { type Request, type Response, type NextFunction } from 'express'

// Admin-only routes. Rejects everything if API_KEY is not configured.
export const requireApiKey = (
  req: Request<any>,
  res: Response,
  next: NextFunction
) => {
  const apiKey = process.env.API_KEY
  if (!apiKey || req.headers['x-api-key'] !== apiKey) {
    res.status(403).send('Forbidden')
    return
  }
  next()
}
