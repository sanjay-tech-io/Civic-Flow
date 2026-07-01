import { Queue } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
export const completionQueue = new Queue('completion-validation', { connection: bullConnection() })
