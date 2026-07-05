import { prisma } from '../../db/prisma'
import { audit } from '../../middleware/audit.middleware'
import { logger } from '../../utils/logger'
import { runCompletionValidation } from './completion-pipeline.service'

export async function completeTask(taskId: string, userId: string, body: { afterImageUrl: string; completionNotes: string; workerLat: number; workerLng: number }) {
  const task = await prisma.task.findUniqueOrThrow({ where: { id: taskId } })
  if (task.workerId !== userId) throw new Error('Task does not belong to worker')
  // Marks SUBMITTED, not COMPLETED - the completion validation below decides PASS/FAIL after
  // the response is sent, so the AI call never blocks this request/response path.
  const updated = await prisma.task.update({ where: { id: taskId }, data: { status: 'SUBMITTED', afterImageUrl: body.afterImageUrl, completionNotes: body.completionNotes } })
  await audit(userId, 'SUBMIT_TASK_COMPLETION', 'Task', taskId, { workerLat: body.workerLat, workerLng: body.workerLng })
  setImmediate(() => runCompletionValidation(taskId, body.workerLat, body.workerLng).catch(err => logger.error('completion pipeline failed', { taskId, err })))
  return updated
}
