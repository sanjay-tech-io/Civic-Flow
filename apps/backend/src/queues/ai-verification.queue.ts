import { Queue } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
export const aiVerificationQueue = new Queue('ai-verification', { connection: bullConnection() })
