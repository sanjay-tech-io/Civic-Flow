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
