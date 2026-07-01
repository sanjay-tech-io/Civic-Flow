export type Role = 'CITIZEN' | 'MUNICIPAL_OFFICER' | 'WORKER' | 'ADMIN' | 'SUPER_ADMIN'
export type ReportStatus = 'PENDING' | 'VERIFIED' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED' | 'DUPLICATE'
export type Severity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'EMERGENCY'
export type TaskStatus = 'ASSIGNED' | 'IN_PROGRESS' | 'SUBMITTED' | 'COMPLETED' | 'FAILED'
export interface User { id: string; name: string; email: string; role: Role; trustScore: number; rewardPoints: number; phone?: string; profileImage?: string; fcmToken?: string }
export interface Report { id: string; userId: string; title: string; description: string; issueCategory: string; severity: Severity; status: ReportStatus; latitude: number; longitude: number; aiVerificationScore?: number; reporterCount: number; departmentId?: string; createdAt: string; updatedAt: string; media?: ReportMedia[] }
export interface ReportMedia { id: string; reportId: string; mediaType: 'IMAGE' | 'VIDEO'; mediaUrl: string; thumbnailUrl?: string }
export interface Task { id: string; reportId: string; workerId: string; departmentId: string; status: TaskStatus; assignedAt: string; completedAt?: string; completionNotes?: string; beforeImageUrl?: string; afterImageUrl?: string; aiCompletionScore?: number }
export interface Department { id: string; name: string; description?: string; priorityLevel: number }
export interface Notification { id: string; userId: string; title: string; message: string; type: string; isRead: boolean; createdAt: string }
export interface MapPoint { id: string; latitude: number; longitude: number; severity: Severity; title?: string; status?: ReportStatus }

export interface ReportStatusHistoryEntry { id: string; reportId: string; status: ReportStatus; note?: string; changedAt: string }

export interface AiVerifyImageResult { isAuthentic: boolean; confidence: number; verdict: 'OK' | 'Suspect' | 'Tampered'; flags: string[]; gpsMatch: boolean; timestampMatch: boolean; tamperDetected: boolean }
export interface AiRelevanceResult { relevanceScore: number; clipSimilarity: number; detectedObjects: string[]; objectMatchScore: number; pass: boolean }
export interface AiDuplicateResult { isDuplicate: boolean; masterReportId: string | null; hashSimilarity: number; semanticSimilarity: number; clusterSize: number }
export interface AiSeverityResult { severity: Severity; priorityScore: number; reasoning: string }
export interface AiRouteResult { assignedDepartment: string; autoDispatched: boolean; reason: string }
export interface AiCompletionResult { validationResult: 'PASS' | 'FAIL'; confidence: number; gpsMatch: boolean; clipSimilarityScore: number; changeDetected: boolean; failReason: string | null }

// Socket.IO event contracts shared between the Fastify app, BullMQ workers, and the Next.js client.
export interface ServerToClientEvents {
  'report:created': (report: Report) => void
  'report:verified': (payload: { reportId: string; status: ReportStatus; severity: Severity; aiVerificationScore?: number }) => void
  'report:rejected': (payload: { reportId: string; reason: string }) => void
  'task:assigned': (task: Task) => void
  'task:completed': (task: Task) => void
  'task:validation-failed': (payload: { taskId: string; reportId: string; failReason: string }) => void
  'worker:location': (payload: { workerId: string; lat: number; lng: number }) => void
  'notification:new': (notification: Notification) => void
  'dashboard:refresh': () => void
}
export interface ClientToServerEvents {
  join: (userId: string) => void
  'join-municipal': () => void
  'worker:location': (payload: { workerId: string; lat: number; lng: number }) => void
}
