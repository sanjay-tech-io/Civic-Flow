import { readFile } from 'fs/promises'
import path from 'path'
import type { AiCompletionResult, AiDuplicateResult, AiRelevanceResult, AiRouteResult, AiSeverityResult, AiVerifyImageResult } from '../types/ai-contract'
import { logger } from './logger'

// Shared HTTP client for calling services/ai. Invoked from the report/task pipeline modules
// (modules/reports/ai-pipeline.service.ts, modules/tasks/completion-pipeline.service.ts) via
// setImmediate after the citizen/worker-facing HTTP response has already been sent, so a slow
// or retried AI call never blocks that response.
const AI_BASE = process.env.AI_SERVICE_URL || 'http://localhost:8001'
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads')
const TIMEOUT_MS = 15_000
const RETRY_ATTEMPTS = 2

const MIME_BY_EXT: Record<string, string> = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime' }

// Handles both local-disk paths ("/uploads/x.jpg", LocalDiskAdapter) and absolute URLs
// (Supabase/S3-hosted media) - branching on URL shape rather than checking STORAGE_DRIVER
// directly means this also works correctly in a mixed environment (older local-disk records
// alongside newer externally-hosted ones), not just a hard cutover.
async function loadMediaFile(mediaUrl: string): Promise<Blob> {
  if (/^https?:\/\//.test(mediaUrl)) {
    const res = await fetch(mediaUrl)
    if (!res.ok) throw new Error(`Failed to fetch media from ${mediaUrl}: ${res.status}`)
    const contentType = res.headers.get('content-type') || MIME_BY_EXT[path.extname(mediaUrl).toLowerCase()] || 'application/octet-stream'
    return new Blob([await res.arrayBuffer()], { type: contentType })
  }
  const filename = mediaUrl.replace(/^\/?uploads\//, '')
  const buffer = await readFile(path.join(UPLOAD_DIR, filename))
  return new Blob([buffer], { type: MIME_BY_EXT[path.extname(filename).toLowerCase()] || 'application/octet-stream' })
}

async function withRetry<T>(endpoint: string, requestId: string | undefined, fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown
  for (let attempt = 0; attempt <= RETRY_ATTEMPTS; attempt++) {
    try {
      return await fn()
    } catch (err) {
      lastErr = err
      const willRetry = attempt < RETRY_ATTEMPTS
      logger.warn('ai-client call failed', { endpoint, requestId, attempt, willRetry, error: err instanceof Error ? err.message : String(err) })
      if (willRetry) await new Promise(r => setTimeout(r, 500 * 2 ** attempt))
    }
  }
  logger.error('ai-client call exhausted retries', { endpoint, requestId })
  throw lastErr
}

async function callAi<T>(endpoint: string, init: RequestInit, requestId?: string): Promise<T> {
  return withRetry(endpoint, requestId, async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    try {
      const res = await fetch(`${AI_BASE}${endpoint}`, { ...init, signal: controller.signal, headers: { ...(init.headers || {}), ...(requestId ? { 'x-request-id': requestId } : {}) } })
      if (!res.ok) throw new Error(`AI service ${endpoint} responded ${res.status}`)
      return (await res.json()) as T
    } finally {
      clearTimeout(timer)
    }
  })
}

export async function verifyImage(mediaUrl: string, lat: number, lng: number, submittedAt: string, requestId?: string) {
  const form = new FormData()
  form.append('image', await loadMediaFile(mediaUrl), 'image')
  form.append('submitted_lat', String(lat))
  form.append('submitted_lng', String(lng))
  form.append('submitted_timestamp', submittedAt)
  return callAi<AiVerifyImageResult>('/ai/verify-image', { method: 'POST', body: form }, requestId)
}

export async function checkRelevance(mediaUrl: string, description: string, requestId?: string) {
  const form = new FormData()
  form.append('image', await loadMediaFile(mediaUrl), 'image')
  form.append('description', description)
  return callAi<AiRelevanceResult>('/ai/check-relevance', { method: 'POST', body: form }, requestId)
}

export async function checkDuplicate(reportId: string, lat: number, lng: number, description: string, mediaUrl: string, requestId?: string) {
  const form = new FormData()
  form.append('report_id', reportId)
  form.append('latitude', String(lat))
  form.append('longitude', String(lng))
  form.append('description', description)
  form.append('image', await loadMediaFile(mediaUrl), 'image')
  return callAi<AiDuplicateResult>('/ai/check-duplicate', { method: 'POST', body: form }, requestId)
}

export async function predictSeverity(payload: { issue_category: string; reporter_count: number; latitude: number; longitude: number; description: string }, requestId?: string) {
  return callAi<AiSeverityResult>('/ai/predict-severity', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }, requestId)
}

export async function routeDepartment(payload: { issue_category: string; severity: string }, requestId?: string) {
  return callAi<AiRouteResult>('/ai/route-department', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }, requestId)
}

export async function validateCompletion(payload: { beforeImageUrl: string; afterImageUrl: string; taskLat: number; taskLng: number; workerLat: number; workerLng: number; issueCategory: string }, requestId?: string) {
  const form = new FormData()
  form.append('before_image', await loadMediaFile(payload.beforeImageUrl), 'before')
  form.append('after_image', await loadMediaFile(payload.afterImageUrl), 'after')
  form.append('task_lat', String(payload.taskLat))
  form.append('task_lng', String(payload.taskLng))
  form.append('worker_lat', String(payload.workerLat))
  form.append('worker_lng', String(payload.workerLng))
  form.append('issue_category', payload.issueCategory)
  return callAi<AiCompletionResult>('/ai/validate-completion', { method: 'POST', body: form }, requestId)
}

export async function indexResolvedReport(payload: { reportId: string; description: string; issueCategory: string; severity: string; department: string; resolutionTime: string }, requestId?: string) {
  return callAi<{ indexed: boolean }>('/ai/index-resolved-report', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ report_id: payload.reportId, description: payload.description, issue_category: payload.issueCategory, severity: payload.severity, department: payload.department, resolution_time: payload.resolutionTime })
  }, requestId)
}
