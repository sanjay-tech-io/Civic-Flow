import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Camera, Navigation, Send } from 'lucide-react'
import { useGeolocation } from '@/hooks/useGeolocation'
import { useSocket } from '@/hooks/useSocket'
import { currentUser } from '@/lib/auth'
import { haversineKm } from '@/lib/distance'
import { useCompleteTask, useMyTasks, type WorkerTask } from '@/lib/queries/useTasks'
import BeforeAfterViewer from '@/components/shared/BeforeAfterViewer'
import SeverityBadge from '@/components/shared/SeverityBadge'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
const IssueMap = lazy(() => import('@/components/maps/IssueMap'))

const SEVERITY_RANK: Record<string, number> = { EMERGENCY: 5, CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 }

// Anti-fraud note: `capture="environment"` is the standard web mechanism for nudging mobile
// browsers to open the camera instead of the gallery picker - it is not a hard guarantee on
// every browser/OS (some still allow picking an existing file). The AI service's completion
// validation (GPS distance + before/after diff, see completion_validator.py) is the real
// backstop against a stale/reused photo, not this input alone.
export default function DashboardWorker() {
  const { t } = useTranslation('WorkerDashboard')
  const user = currentUser()
  const geo = useGeolocation()
  const socket = useSocket(user?.id)
  const queryClient = useQueryClient()
  const { data: tasks = [], isLoading } = useMyTasks()

  useEffect(() => { geo.capture() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const refresh = () => queryClient.invalidateQueries({ queryKey: ['tasks', 'my'] })
    socket.on('task:completed', refresh)
    socket.on('task:validation-failed', refresh)
    return () => { socket.off('task:completed', refresh); socket.off('task:validation-failed', refresh) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const sortedTasks = useMemo(() => {
    const list = [...tasks]
    if (geo.position) {
      list.sort((a, b) => {
        const rankDiff = SEVERITY_RANK[b.report.severity] - SEVERITY_RANK[a.report.severity]
        if (rankDiff !== 0) return rankDiff
        return haversineKm(geo.position!.lat, geo.position!.lng, a.report.latitude, a.report.longitude) - haversineKm(geo.position!.lat, geo.position!.lng, b.report.latitude, b.report.longitude)
      })
    }
    return list
  }, [tasks, geo.position])

  return (
    <div className="grid gap-5">
      <h1 className="font-heading text-3xl font-black">{t('title')}</h1>
      {isLoading && <div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-96 w-full" /><Skeleton className="h-96 w-full" /></div>}
      {!isLoading && sortedTasks.length === 0 && <p className="py-8 text-center text-slate-500">{t('noTasks')}</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {sortedTasks.map(task => <TaskCard key={task.id} task={task} t={t} />)}
      </div>
    </div>
  )
}

function TaskCard({ task, t }: { task: WorkerTask; t: (k: string, values?: any) => string }) {
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [notes, setNotes] = useState(task.completionNotes || 'Resolved and verified on site.')
  const [error, setError] = useState('')
  const completeTask = useCompleteTask()

  function pickPhoto(f: File) {
    setFile(f)
    setPreview(URL.createObjectURL(f))
    setError('')
  }

  async function submit() {
    if (!file) { setError(t('errorNoPhoto')); return }
    setError('')
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 })
      )
      await completeTask.mutateAsync({ taskId: task.id, file, notes, lat: position.coords.latitude, lng: position.coords.longitude })
      setFile(null)
      setPreview('')
    } catch (e: any) {
      setError(e.message || t('errorLocation'))
    }
  }

  return (
    <article className="card grid gap-3 p-4">
      <h2 className="font-heading text-xl font-bold">{task.report.title}</h2>
      <p>{task.report.description}</p>
      <SeverityBadge severity={task.report.severity} />

      {task.status === 'SUBMITTED' && <p role="status" className="text-civic-accent">{t('pendingVerification')}</p>}
      {task.status === 'COMPLETED' && <p role="status" className="text-civic-success">{t('passTitle')} — {t('passBody')}</p>}
      {task.status === 'FAILED' && <p role="alert" className="text-civic-critical">{t('failTitle')} — {t('failBody', { reason: task.completionNotes?.split('[AI]').pop()?.trim() || '' })}</p>}

      <BeforeAfterViewer beforeUrl={task.beforeImageUrl} afterUrl={preview} beforeLabel="Citizen-submitted photo" afterLabel="Your live photo" />
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <IssueMap reports={[{ id: task.id, title: task.report.title, latitude: task.report.latitude, longitude: task.report.longitude, severity: task.report.severity }]} />
      </Suspense>
      <a
        className="btn border border-slate-300"
        target="_blank"
        rel="noreferrer"
        href={`https://www.google.com/maps/dir/?api=1&destination=${task.report.latitude},${task.report.longitude}`}
      >
        <Navigation size={18} aria-hidden="true" className="mr-2" />{t('navigate')}
      </a>

      {(task.status === 'ASSIGNED' || task.status === 'IN_PROGRESS' || task.status === 'FAILED') && (
        <>
          <label className="btn border border-slate-300">
            <Camera size={18} aria-hidden="true" className="mr-2" />{preview ? t('retakeLivePhoto') : (task.status === 'FAILED' ? t('resubmit') : t('takeLivePhoto'))}
            <input hidden type="file" accept="image/*" capture="environment" onChange={e => e.target.files?.[0] && pickPhoto(e.target.files[0])} />
          </label>
          <Textarea aria-label={t('completionNotesLabel')} value={notes} onChange={e => setNotes(e.target.value)} />
          {error && <p className="text-civic-critical" role="alert">{error}</p>}
          <Button disabled={completeTask.isPending} onClick={submit}>
            <Send size={18} aria-hidden="true" className="mr-2" />{completeTask.isPending ? t('submitting') : t('submitButton')}
          </Button>
        </>
      )}
    </article>
  )
}
