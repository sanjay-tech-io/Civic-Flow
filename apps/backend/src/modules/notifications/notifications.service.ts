import { prisma } from '../../db/prisma'
import { admin } from '../../plugins/firebase.plugin'
import { io } from '../../utils/socketEmitter'
export async function sendPushNotification(fcmToken: string, title: string, body: string, type: string) { await admin.messaging().send({ token: fcmToken, notification: { title, body }, data: { type } }) }
export async function notify(userId: string, title: string, message: string, type: any) {
  const row = await prisma.notification.create({ data: { userId, title, message, type } })
  const user = await prisma.user.findUnique({ where: { id: userId } })
  if (user?.fcmToken) await sendPushNotification(user.fcmToken, title, message, type).catch(() => undefined)
  io.to(userId).emit('notification:new', row as any)
  return row
}
