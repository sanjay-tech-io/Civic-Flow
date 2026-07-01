import { Queue } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
export const analyticsQueue = new Queue('analytics', { connection: bullConnection() })
export async function scheduleNightlyAnalytics() { await analyticsQueue.upsertJobScheduler('nightly-analytics', { pattern: '0 0 * * *' }, { name: 'aggregate', data: {} }) }
