import { createHash } from 'crypto'
import { prisma } from '../../db/prisma'
import { hashPassword, verifyPassword } from '../../utils/hash'
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/token'
import { audit } from '../../middleware/audit.middleware'

const REFRESH_TOKEN_TTL_MS = 7 * 86400 * 1000

function hashToken(token: string) { return createHash('sha256').update(token).digest('hex') }

// Plain `new Error()` has no `.statusCode`, so Fastify's global error handler
// (app.ts) falls back to 500 for it. Auth failures are client errors, not
// server errors - attach a statusCode so they map to the right HTTP status.
function httpError(statusCode: number, message: string) {
  const err: any = new Error(message)
  err.statusCode = statusCode
  return err
}

async function storeRefreshToken(userId: string, token: string) {
  await prisma.refreshToken.create({ data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS) } })
}

// audit() is a non-critical side effect (compliance/bookkeeping) - awaiting it here would add a
// full extra round-trip to Neon on the auth critical path for no benefit to the caller. Fired
// without blocking the response; .catch() only to avoid an unhandled rejection if it fails.
function auditInBackground(userId: string, action: string, entityType: string, entityId: string) {
  audit(userId, action, entityType, entityId).catch(err => console.error('audit write failed', err))
}

export async function registerCitizen(input: any) { const exists = await prisma.user.findUnique({ where: { email: input.email } }); if (exists) throw httpError(409, 'Email already registered'); const user = await prisma.user.create({ data: { name: input.name, email: input.email, phone: input.phone, passwordHash: await hashPassword(input.password), role: 'CITIZEN' } }); auditInBackground(user.id, 'REGISTER', 'User', user.id); return issueTokens(user) }

export async function login(input: any) {
  const user = await prisma.user.findUnique({ where: { email: input.email } })
  if (!user?.passwordHash || !(await verifyPassword(input.password, user.passwordHash))) throw httpError(401, 'Invalid credentials')
  if (!user.isActive) throw httpError(403, 'Account is deactivated')
  const tokens = issueTokens(user)
  await storeRefreshToken(user.id, tokens.refreshToken)
  auditInBackground(user.id, 'LOGIN', 'User', user.id)
  return tokens
}

export function issueTokens(user: any) { const safe = { id: user.id, email: user.email, role: user.role }; return { user: { ...safe, name: user.name, trustScore: user.trustScore, rewardPoints: user.rewardPoints }, accessToken: signAccessToken(safe), refreshToken: signRefreshToken(safe) } }

export async function refresh(token: string) {
  let payload
  try {
    payload = verifyRefreshToken(token)
  } catch {
    throw httpError(401, 'Refresh token expired')
  }
  const existing = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(token) } })
  if (!existing) throw httpError(401, 'Refresh token expired')

  if (existing.revokedAt) {
    // This exact token was already rotated away once. Presenting it again means it (or a
    // token from the same login) has likely been stolen - kill every session for this user,
    // not just this one token, and force a fresh login everywhere.
    await prisma.refreshToken.deleteMany({ where: { userId: existing.userId } })
    throw httpError(401, 'Refresh token reuse detected - all sessions have been revoked, please log in again')
  }

  if (existing.expiresAt < new Date()) {
    await prisma.refreshToken.delete({ where: { id: existing.id } })
    throw httpError(401, 'Refresh token expired')
  }

  // Revoking the old token and looking up the user are independent - run them concurrently
  // instead of two sequential round-trips. The expired-token sweep is opportunistic, global
  // cleanup unrelated to this specific request; it doesn't need to block the response either.
  const [, user] = await Promise.all([
    prisma.refreshToken.update({ where: { id: existing.id }, data: { revokedAt: new Date() } }),
    prisma.user.findUniqueOrThrow({ where: { id: payload.id } })
  ])
  prisma.refreshToken.deleteMany({ where: { expiresAt: { lt: new Date() } } }).catch(err => console.error('expired refresh token sweep failed', err))
  if (!user.isActive) throw httpError(403, 'Account is deactivated')
  const tokens = issueTokens(user)
  await storeRefreshToken(user.id, tokens.refreshToken)
  return tokens
}

export async function revokeRefreshToken(token: string) {
  await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(token) } })
}
