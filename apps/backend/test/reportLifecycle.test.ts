import { beforeEach, describe, expect, it, vi } from 'vitest'

// These tests exercise the pipeline's business logic (state transitions, branching on AI
// results) by calling the exported pipeline functions directly - no queue, no real Redis,
// no real Socket.IO server.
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
vi.mock('../src/modules/notifications/notifications.service', () => ({ notify: vi.fn() }))

import { prisma } from '../src/db/prisma'
import * as aiClient from '../src/utils/aiClient'
import { notify } from '../src/modules/notifications/notifications.service'
import { runAiVerification, runDuplicateCheck } from '../src/modules/reports/ai-pipeline.service'
import { runCompletionValidation } from '../src/modules/tasks/completion-pipeline.service'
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
    ;(aiClient.checkDuplicate as any).mockResolvedValue({ isDuplicate: false, masterReportId: null, hashSimilarity: 0.1, semanticSimilarity: 0.2, clusterSize: 1 })
    ;(aiClient.predictSeverity as any).mockResolvedValue({ severity: 'HIGH', priorityScore: 78, reasoning: 'pothole near accessibility zone' })
    ;(aiClient.routeDepartment as any).mockResolvedValue({ assignedDepartment: 'Road Division', autoDispatched: true, reason: 'HIGH severity auto-dispatch' })

    // runAiVerification chains straight through duplicate-check and severity assessment
    // in-process now (no queue in between), so one call runs the whole verify pipeline.
    await runAiVerification('report-1')

    expect(db._state.aiLogs.get('report-1')).toMatchObject({ authenticityScore: 92, clipScore: 0.7, duplicateScore: 0.2, severityScore: 78 })

    const verifiedReport = db._state.reports.get('report-1')
    expect(verifiedReport.severity).toBe('HIGH')
    expect(verifiedReport.status).toBe('IN_PROGRESS') // auto-dispatched, so past VERIFIED already
    expect(verifiedReport.departmentId).toBe('dept-road')
    const task = [...db._state.tasks.values()].find((t: any) => t.reportId === 'report-1')
    expect(task).toMatchObject({ workerId: 'worker-1', departmentId: 'dept-road', beforeImageUrl: '/uploads/before.jpg' })
    expect(notify).toHaveBeenCalledWith('worker-1', expect.anything(), expect.anything(), 'TASK_ASSIGNED')

    const completed = await completeTask(task.id, 'worker-1', { afterImageUrl: '/uploads/after.jpg', completionNotes: 'Fixed', workerLat: 12.9716, workerLng: 77.5946 })
    expect(completed.status).toBe('SUBMITTED')

    ;(aiClient.validateCompletion as any).mockResolvedValue({ validationResult: 'PASS', confidence: 88, gpsMatch: true, clipSimilarityScore: 0.5, changeDetected: true, failReason: null })
    ;(aiClient.indexResolvedReport as any).mockResolvedValue({ indexed: true })
    await runCompletionValidation(task.id, 12.9716, 77.5946)

    expect(db._state.tasks.get(task.id).status).toBe('COMPLETED')
    expect(db._state.reports.get('report-1').status).toBe('COMPLETED')
    expect(aiClient.indexResolvedReport).toHaveBeenCalled()
  })

  it('rejects a report when the image fails authenticity verification', async () => {
    seedReport('report-2')
    ;(aiClient.verifyImage as any).mockResolvedValue({ isAuthentic: false, confidence: 40, verdict: 'Tampered', flags: ['edge_energy_high'], gpsMatch: false, timestampMatch: true, tamperDetected: true })

    await runAiVerification('report-2')

    expect(db._state.reports.get('report-2').status).toBe('REJECTED')
    expect(aiClient.checkDuplicate).not.toHaveBeenCalled()
    expect(notify).toHaveBeenCalledWith('citizen-1', expect.anything(), expect.anything(), 'ESCALATION')
  })

  it('merges a duplicate report into the matched master and escalates at the reporter threshold', async () => {
    seedReport('report-master')
    db._state.reports.set('report-master', { ...db._state.reports.get('report-master'), reporterCount: 11, severity: 'HIGH' })
    seedReport('report-dup')

    ;(aiClient.checkDuplicate as any).mockResolvedValue({ isDuplicate: true, masterReportId: 'report-master', hashSimilarity: 0.95, semanticSimilarity: 0.9, clusterSize: 2 })
    await runDuplicateCheck('report-dup')

    const master = db._state.reports.get('report-master')
    expect(master.reporterCount).toBe(12)
    expect(master.severity).toBe('CRITICAL') // crossed the 12-reporter threshold
    expect(db._state.reports.get('report-dup').status).toBe('DUPLICATE')
    expect(aiClient.predictSeverity).not.toHaveBeenCalled() // duplicates don't get their own severity pass
  })

  it('sends a task back to the worker when completion validation fails', async () => {
    seedReport('report-3')
    db._state.tasks.set('task-3', { id: 'task-3', reportId: 'report-3', workerId: 'worker-1', departmentId: 'dept-road', status: 'SUBMITTED', beforeImageUrl: '/uploads/before.jpg', afterImageUrl: '/uploads/after.jpg' })

    ;(aiClient.validateCompletion as any).mockResolvedValue({ validationResult: 'FAIL', confidence: 20, gpsMatch: false, clipSimilarityScore: 0.98, changeDetected: false, failReason: 'Issue not resolved - evidence mismatch. Please re-submit.' })
    await runCompletionValidation('task-3', 12.9716, 77.5946)

    const task = db._state.tasks.get('task-3')
    expect(task.status).toBe('FAILED')
    expect(db._state.reports.get('report-3').status).toBe('PENDING') // untouched - stays wherever it was, not marked COMPLETED
    expect(notify).toHaveBeenCalledWith('worker-1', expect.anything(), expect.anything(), 'ESCALATION')
  })
})
