import { Queue } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
export const severityQueue = new Queue('severity', { connection: bullConnection() })
