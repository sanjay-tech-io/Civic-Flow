// Minimal structured JSON logger shared by the Fastify app's request logs (via app.log,
// pino) and the BullMQ worker processes (which have no Fastify instance to log through).
// Every log line here should include reportId and/or jobId so a single report's journey
// through ai-verification -> duplicate -> severity -> completion can be grepped as one trail.
type LogFields = Record<string, unknown>

function write(level: 'info' | 'warn' | 'error', message: string, fields: LogFields) {
  const line = JSON.stringify({ level, message, timestamp: new Date().toISOString(), ...fields })
  if (level === 'error') console.error(line)
  else if (level === 'warn') console.warn(line)
  else console.log(line)
}

export const logger = {
  info: (message: string, fields: LogFields = {}) => write('info', message, fields),
  warn: (message: string, fields: LogFields = {}) => write('warn', message, fields),
  error: (message: string, fields: LogFields = {}) => write('error', message, fields)
}
