import { Queue } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
export const duplicateQueue = new Queue('duplicate', { connection: bullConnection() })
