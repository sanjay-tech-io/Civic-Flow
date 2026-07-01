import { prisma } from '../../db/prisma'
import { audit } from '../../middleware/audit.middleware'
import { completionQueue } from '../../queues/completion.queue'

export async function completeTask(taskId: string, userId: string, body: { afterImageUrl: string; completionNotes: string; workerLat: number; workerLng: number }) {
  const task = await prisma.task.findUniqueOrThrow({ where: { id: taskId } })
  if (task.workerId !== userId) throw new Error('Task does not belong to worker')
  // Marks SUBMITTED, not COMPLETED - the completion-validation queue decides PASS/FAIL
  // asynchronously (see workers/completion.worker.ts) so the AI call never blocks this
  // request/response path.
  const updated = await prisma.task.update({ where: { id: taskId }, data: { status: 'SUBMITTED', afterImageUrl: body.afterImageUrl, completionNotes: body.completionNotes } })
  await audit(userId, 'SUBMIT_TASK_COMPLETION', 'Task', taskId, { workerLat: body.workerLat, workerLng: body.workerLng })
  await completionQueue.add('validate-completion', { taskId, workerLat: body.workerLat, workerLng: body.workerLng }, { attempts: 3, backoff: { type: 'exponential', delay: 5000 } })
  return updated
}
