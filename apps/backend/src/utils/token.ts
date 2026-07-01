import jwt from 'jsonwebtoken'
export type TokenUser = { id: string; email: string; role: string }
export function signAccessToken(user: TokenUser) { return jwt.sign(user, process.env.JWT_SECRET!, { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }) }
export function signRefreshToken(user: TokenUser) { return jwt.sign(user, process.env.JWT_REFRESH_SECRET!, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }) }
export function verifyRefreshToken(token: string) { return jwt.verify(token, process.env.JWT_REFRESH_SECRET!) as TokenUser }
