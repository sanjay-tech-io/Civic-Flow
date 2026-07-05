import fp from 'fastify-plugin'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',').map(o => o.trim())
export default fp(async app => {
  await app.register(helmet, {
    // Default Helmet CSP is same-origin-only, which would block Swagger UI's bundled inline
    // scripts/styles at /docs. This backend otherwise only ever returns JSON (CSP doesn't
    // meaningfully restrict non-HTML API responses) - the CSP that actually governs what the
    // citizen-facing Next.js app can load (Leaflet/OSM tiles, Socket.IO, this API) belongs on
    // the frontend's own responses, not here.
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'", 'data:']
      }
    }
  })
  await app.register(cors, { origin: allowedOrigins, credentials: true })
})
