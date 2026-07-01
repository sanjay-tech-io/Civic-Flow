import Redis, { RedisOptions } from 'ioredis'

const REDIS_OPTIONS: RedisOptions = { maxRetriesPerRequest: null }

// Upstash (and most hosted Redis) give you a single rediss://default:<token>@<host>:<port>
// connection string rather than separate host/port/password - prefer REDIS_URL when it's
// set, and only fall back to REDIS_HOST/REDIS_PORT for a plain local Redis install with no
// auth/TLS. Every place that opens a Redis connection (Fastify decorator, BullMQ queues/
// workers, the Socket.IO adapter and its worker-side emitter) goes through this so there's
// one place to get the hosted-vs-local distinction right.
export function createRedisConnection(): Redis {
  if (process.env.REDIS_URL) return new Redis(process.env.REDIS_URL, REDIS_OPTIONS)
  return new Redis({ host: process.env.REDIS_HOST || 'localhost', port: Number(process.env.REDIS_PORT || 6379), ...REDIS_OPTIONS })
}
