import { beforeEach, describe, expect, it, vi } from 'vitest'

// Neutralize real BullMQ/Redis - these tests exercise the pipeline's business logic
// (state transitions, branching on AI results) by calling the exported processor
// functions directly, not by running real queues.
vi.mock('bullmq', () => ({ Worker: class { constructor() {} } }))
vi.mock('../src/plugins/bullmq.plugin', () => ({ bullConnection: () => ({}) }))
vi.mock('../src/db/prisma', async () => {
  const { createFakePrisma } = await import('./fixtures/fakePrisma')
  return { prisma: createFakePrisma() }
})
vi.mock('../src/utils/socketEmitter', () => ({ io: { to: () => ({ emit: vi.fn() }) } }))
vi.mock('../src/utils/aiClient', () => ({
  verifyImage: vi.fn(),
  checkRelevance: vi.fn(),
  checkDuplicate: vi.fn(),
  predictSeverity: vi.fn(),
  routeDepartment: vi.fn(),
  validateCompletion: vi.fn(),
  indexResolvedReport: vi.fn()
}))
vi.mock('../src/queues/duplicate.queue', () => ({ duplicateQueue: { add: vi.fn() } }))
vi.mock('../src/queues/severity.queue', () => ({ severityQueue: { add: vi.fn() } }))
vi.mock('../src/queues/notification.queue', () => ({ notificationQueue: { add: vi.fn() } }))
vi.mock('../src/queues/completion.queue', () => ({ completionQueue: { add: vi.fn() } }))

import { prisma } from '../src/db/prisma'
import * as aiClient from '../src/utils/aiClient'
import { duplicateQueue } from '../src/queues/duplicate.queue'
import { severityQueue } from '../src/queues/severity.queue'
import { notificationQueue } from '../src/queues/notification.queue'
import { completionQueue } from '../src/queues/completion.queue'
import { processAiVerification } from '../src/workers/ai-verification.worker'
import { processDuplicateCheck } from '../src/workers/duplicate.worker'
import { processSeverityAssessment } from '../src/workers/severity.worker'
import { processCompletionValidation } from '../src/workers/completion.worker'
import { completeTask } from '../src/modules/tasks/tasks.service'

const db = prisma as any

function seedReport(id: string) {
  db.seedReport({
    id,
    userId: 'citizen-1',
    title: 'Pothole near school',
    description: 'Large pothole blocking wheelchair access',
    issueCategory: 'pothole',
    severity: 'LOW',
    status: 'PENDING',
    latitude: 12.9716,
    longitude: 77.5946,
    reporterCount: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
    media: [{ id: 'media-1', mediaUrl: '/uploads/before.jpg', mediaType: 'IMAGE' }]
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  db._state.reports.clear()
  db._state.tasks.clear()
  db._state.aiLogs.clear()
  db._state.statusHistory.length = 0
  db.seedDepartment({ id: 'dept-road', name: 'Road Division' })
  db.seedUser({ id: 'worker-1', role: 'WORKER' })
})

describe('report lifecycle: verify -> dispatch -> complete -> validate', () => {
  it('runs the full happy path end to end', async () => {
    seedReport('report-1')

    ;(aiClient.verifyImage as any).mockResolvedValue({ isAuthentic: true, confidence: 92, verdict: 'OK', flags: [], gpsMatch: true, timestampMatch: true, tamperDetected: false })
    ;(aiClient.checkRelevance as any).mockResolvedValue({ relevanceScore: 0.81, clipSimilarity: 0.7, detectedObjects: ['pothole'], objectMatchScore: 0.9, pass: true })
    await processAiVerification({ id: 'job-1', data: { reportId: 'report-1' } })

    expect(db._state.aiLogs.get('report-1')).toMatchObject({ authenticityScore: 92, clipScore: 0.7 })
    expect(duplicateQueue.add).toHaveBeenCalledWith('duplicate-check', { reportId: 'report-1' }, expect.anything())

    ;(aiClient.checkDuplicate as any).mockResolvedValue({ isDuplicate: false, masterReportId: null, hashSimilarity: 0.1, semanticSimilarity: 0.2, clusterSize: 1 })
    await processDuplicateCheck({ id: 'job-2', data: { reportId: 'report-1' } })
    expect(severityQueue.add).toHaveBeenCalledWith('assess-severity', { reportId: 'report-1' }, expect.anything())
    expect(db._state.reports.get('report-1').status).toBe('PENDING') // unchanged by duplicate-check when not a dup

    ;(aiClient.predictSeverity as any).mockResolvedValue({ severity: 'HIGH', priorityScore: 78, reasoning: 'pothole near accessibility zone' })
    ;(aiClient.routeDepartment as any).mockResolvedValue({ assignedDepartment: 'Road Division', autoDispatched: true, reason: 'HIGH severity auto-dispatch' })
    await processSeverityAssessment({ id: 'job-3', data: { reportId: 'report-1' } })

    const verifiedReport = db._state.reports.get('report-1')
    expect(verifiedReport.severity).toBe('HIGH')
    expect(verifiedReport.status).toBe('IN_PROGRESS') // auto-dispatched, so past VERIFIED already
    expect(verifiedReport.departmentId).toBe('dept-road')
    const task = [...db._state.tasks.values()].find((t: any) => t.reportId === 'report-1')
    expect(task).toMatchObject({ workerId: 'worker-1', departmentId: 'dept-road', beforeImageUrl: '/uploads/before.jpg' })
    expect(notificationQueue.add).toHaveBeenCalledWith('notify', expect.objectContaining({ userId: 'worker-1', type: 'TASK_ASSIGNED' }))

    const completed = await completeTask(task.id, 'worker-1', { afterImageUrl: '/uploads/after.jpg', completionNotes: 'Fixed', workerLat: 12.9716, workerLng: 77.5946 })
    expect(completed.status).toBe('SUBMITTED')
    expect(completionQueue.add).toHaveBeenCalledWith('validate-completion', { taskId: task.id, workerLat: 12.9716, workerLng: 77.5946 }, expect.anything())

    ;(aiClient.validateCompletion as any).mockResolvedValue({ validationResult: 'PASS', confidence: 88, gpsMatch: true, clipSimilarityScore: 0.5, changeDetected: true, failReason: null })
    ;(aiClient.indexResolvedReport as any).mockResolvedValue({ indexed: true })
    await processCompletionValidation({ id: 'job-4', data: { taskId: task.id, workerLat: 12.9716, workerLng: 77.5946 } })

    expect(db._state.tasks.get(task.id).status).toBe('COMPLETED')
    expect(db._state.reports.get('report-1').status).toBe('COMPLETED')
    expect(aiClient.indexResolvedReport).toHaveBeenCalled()
  })

  it('rejects a report when the image fails authenticity verification', async () => {
    seedReport('report-2')
    ;(aiClient.verifyImage as any).mockResolvedValue({ isAuthentic: false, confidence: 40, verdict: 'Tampered', flags: ['edge_energy_high'], gpsMatch: false, timestampMatch: true, tamperDetected: true })

    await processAiVerification({ id: 'job-5', data: { reportId: 'report-2' } })

    expect(db._state.reports.get('report-2').status).toBe('REJECTED')
    expect(duplicateQueue.add).not.toHaveBeenCalled()
    expect(notificationQueue.add).toHaveBeenCalledWith('notify', expect.objectContaining({ type: 'ESCALATION' }))
  })

  it('merges a duplicate report into the matched master and escalates at the reporter threshold', async () => {
    seedReport('report-master')
    db._state.reports.set('report-master', { ...db._state.reports.get('report-master'), reporterCount: 11, severity: 'HIGH' })
    seedReport('report-dup')

    ;(aiClient.checkDuplicate as any).mockResolvedValue({ isDuplicate: true, masterReportId: 'report-master', hashSimilarity: 0.95, semanticSimilarity: 0.9, clusterSize: 2 })
    await processDuplicateCheck({ id: 'job-6', data: { reportId: 'report-dup' } })

    const master = db._state.reports.get('report-master')
    expect(master.reporterCount).toBe(12)
    expect(master.severity).toBe('CRITICAL') // crossed the 12-reporter threshold
    expect(db._state.reports.get('report-dup').status).toBe('DUPLICATE')
    expect(severityQueue.add).not.toHaveBeenCalled() // duplicates don't get their own severity pass
  })

  it('sends a task back to the worker when completion validation fails', async () => {
    seedReport('report-3')
    db._state.tasks.set('task-3', { id: 'task-3', reportId: 'report-3', workerId: 'worker-1', departmentId: 'dept-road', status: 'SUBMITTED', beforeImageUrl: '/uploads/before.jpg', afterImageUrl: '/uploads/after.jpg' })

    ;(aiClient.validateCompletion as any).mockResolvedValue({ validationResult: 'FAIL', confidence: 20, gpsMatch: false, clipSimilarityScore: 0.98, changeDetected: false, failReason: 'Issue not resolved - evidence mismatch. Please re-submit.' })
    await processCompletionValidation({ id: 'job-7', data: { taskId: 'task-3', workerLat: 12.9716, workerLng: 77.5946 } })

    const task = db._state.tasks.get('task-3')
    expect(task.status).toBe('FAILED')
    expect(db._state.reports.get('report-3').status).toBe('PENDING') // untouched - stays wherever it was, not marked COMPLETED
    expect(notificationQueue.add).toHaveBeenCalledWith('notify', expect.objectContaining({ userId: 'worker-1', type: 'ESCALATION' }))
  })
})
