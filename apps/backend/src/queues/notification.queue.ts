import { Queue } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
export const notificationQueue = new Queue('notification', { connection: bullConnection() })
