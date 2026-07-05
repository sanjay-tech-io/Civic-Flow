'use client'
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useSocket } from '@/hooks/useSocket'
import { currentUser } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Badge } from '@/components/ui/badge'
import { useMarkNotificationRead, useNotifications, type Notification } from '@/lib/queries/useNotifications'

export default function NotificationBell() {
  const { t } = useTranslation('Nav')
  const user = currentUser()
  const socket = useSocket(user?.id)
  const queryClient = useQueryClient()
  const { data: items = [] } = useNotifications()
  const markRead = useMarkNotificationRead()

  useEffect(() => {
    const onNew = (n: Notification) => {
      queryClient.setQueryData<Notification[]>(['notifications'], old => [n, ...(old || [])])
    }
    socket.on('notification:new', onNew)
    return () => { socket.off('notification:new', onNew) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const unread = items.filter(i => !i.isRead).length

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="icon" className="relative min-h-11 min-w-11" aria-label={`${t('notifications')}${unread > 0 ? ` (${unread})` : ''}`}>
          <Bell size={16} />
          {unread > 0 && <Badge variant="destructive" className="absolute -right-2 -top-2 h-5 min-w-5 justify-center px-1">{unread}</Badge>}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-2">
        {items.length === 0 && <p className="p-3 text-sm text-slate-500">{t('notifications')}: none yet.</p>}
        <ul className="max-h-80 overflow-y-auto">
          {items.slice(0, 10).map(n => (
            <li key={n.id}>
              <button
                onClick={() => !n.isRead && markRead.mutate(n.id)}
                className="block w-full rounded-md p-2 text-left hover:bg-slate-100"
                aria-label={n.title}
              >
                <b className={n.isRead ? 'font-normal' : ''}>{n.title}</b>
                <p className="text-sm text-slate-600">{n.message}</p>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  )
}
