// Mirrors shared/types/index.ts (ServerToClientEvents/ClientToServerEvents). Duplicated here
// rather than imported because apps/backend and shared/ aren't wired as npm workspaces yet -
// tsc's rootDir would reject a cross-package relative import in the build script. Keep in sync
// with shared/types/index.ts until the monorepo has real workspace linking (see Phase 5 TODOs).
import type { Report, Task, Notification, ReportStatus, Severity } from '@prisma/client'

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
