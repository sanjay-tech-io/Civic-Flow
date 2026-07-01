// Response shapes returned by services/ai (FastAPI). Mirrors shared/types/index.ts -
// duplicated for the same reason as types/socket-events.ts (no npm workspace linking yet).
export interface AiVerifyImageResult { isAuthentic: boolean; confidence: number; verdict: 'OK' | 'Suspect' | 'Tampered'; flags: string[]; gpsMatch: boolean; timestampMatch: boolean; tamperDetected: boolean }
export interface AiRelevanceResult { relevanceScore: number; clipSimilarity: number; detectedObjects: string[]; objectMatchScore: number; pass: boolean }
export interface AiDuplicateResult { isDuplicate: boolean; masterReportId: string | null; hashSimilarity: number; semanticSimilarity: number; clusterSize: number }
export interface AiSeverityResult { severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'EMERGENCY'; priorityScore: number; reasoning: string }
export interface AiRouteResult { assignedDepartment: string; autoDispatched: boolean; reason: string }
export interface AiCompletionResult { validationResult: 'PASS' | 'FAIL'; confidence: number; gpsMatch: boolean; clipSimilarityScore: number; changeDetected: boolean; failReason: string | null }
