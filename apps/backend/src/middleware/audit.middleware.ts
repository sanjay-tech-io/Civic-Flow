import { prisma } from '../db/prisma'
export async function audit(userId: string, action: string, entityType: string, entityId: string, metadata?: object) { await prisma.auditLog.create({ data: { userId, action, entityType, entityId, metadata: metadata || {} } }) }
