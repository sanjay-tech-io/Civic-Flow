import fp from 'fastify-plugin'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',').map(o => o.trim())
export default fp(async app => {
  await app.register(helmet, {
    // Default Helmet CSP is same-origin-only, which would block Swagger UI's bundled inline
    // scripts/styles at /docs. This backend otherwise only ever returns JSON (CSP doesn't
    // meaningfully restrict non-HTML API responses) - the CSP that actually governs what the
    // citizen-facing frontend app can load (Leaflet/OSM tiles, Socket.IO, this API) belongs on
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
    },
    // Helmet's default Cross-Origin-Resource-Policy is "same-origin", which silently blocks the
    // frontend (a different origin/port) from rendering <img> tags pointing at this backend's
    // /uploads/ files - the request succeeds (200) but the browser refuses to decode/display the
    // image (confirmed: this was the real reason uploaded/seeded photos never rendered anywhere
    // in the app, independent of which StorageAdapter served them). CORS headers don't cover
    // this - CORP is a separate, stricter mechanism specifically for embedded resources like
    // images/scripts, not XHR/fetch.
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
  await app.register(cors, { origin: allowedOrigins, credentials: true })
})
