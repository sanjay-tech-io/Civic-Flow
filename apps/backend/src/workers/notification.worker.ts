import 'dotenv/config'
import { Worker } from 'bullmq'
import { bullConnection } from '../plugins/bullmq.plugin'
import { notify } from '../modules/notifications/notifications.service'
new Worker('notification', async job => notify(job.data.userId, job.data.title, job.data.message, job.data.type), { connection: bullConnection() })
