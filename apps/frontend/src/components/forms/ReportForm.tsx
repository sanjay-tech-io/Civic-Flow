import { Suspense, lazy, useEffect, useState } from 'react'
import imageCompression from 'browser-image-compression'
import { Camera, MapPin, Mic, Send } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { useGeolocation } from '@/hooks/useGeolocation'
import { useSpeechToText } from '@/hooks/useSpeechToText'
import { useSocket } from '@/hooks/useSocket'
import { currentUser } from '@/lib/auth'
import { useSubmitReport } from '@/lib/queries/useSubmitReport'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
const IssueMap = lazy(() => import('@/components/maps/IssueMap'))

const CATEGORIES = ['pothole', 'broken_streetlight', 'water_leak', 'fallen_tree', 'garbage_overflow', 'exposed_wire', 'damaged_footpath', 'other'] as const

export default function ReportForm() {
  const { t } = useTranslation('Report')
  const user = currentUser()
  const socket = useSocket(user?.id)
  const submitReport = useSubmitReport()

  const [step, setStep] = useState(1)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>(CATEGORIES[0])
  const [description, setDescription] = useState('')
  const [title, setTitle] = useState('')
  const [result, setResult] = useState<{ offline: true } | { offline: false; report: any } | null>(null)
  const [verification, setVerification] = useState<{ status: 'verifying' | 'verified' | 'rejected'; reason?: string }>({ status: 'verifying' })
  const geo = useGeolocation()
  const speech = useSpeechToText()
  const [isOnline, setIsOnline] = useState(true)

  useEffect(() => { if (speech.text) setDescription(speech.text) }, [speech.text])
  useEffect(() => {
    setIsOnline(navigator.onLine)
    const goOnline = () => setIsOnline(true)
    const goOffline = () => setIsOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => { window.removeEventListener('online', goOnline); window.removeEventListener('offline', goOffline) }
  }, [])

  // Once a report is submitted (not offline-queued), watch this citizen's own socket room for
  // the AI pipeline's verdict instead of polling.
  useEffect(() => {
    if (!result || result.offline) return
    const reportId = result.report.id
    const onVerified = (payload: { reportId: string }) => { if (payload.reportId === reportId) setVerification({ status: 'verified' }) }
    const onRejected = (payload: { reportId: string; reason: string }) => { if (payload.reportId === reportId) setVerification({ status: 'rejected', reason: payload.reason }) }
    socket.on('report:verified', onVerified)
    socket.on('report:rejected', onRejected)
    return () => { socket.off('report:verified', onVerified); socket.off('report:rejected', onRejected) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result])

  async function pick(f: File) {
    const compressed = f.type.startsWith('image/') ? await imageCompression(f, { maxSizeMB: 1, maxWidthOrHeight: 1600 }) : f
    setFile(compressed)
    setPreview(URL.createObjectURL(compressed))
    localStorage.setItem('civicflowDraft', '1')
  }

  async function submit() {
    const payload = {
      title: title || category.replace('_', ' '),
      description,
      issueCategory: category,
      latitude: geo.position?.lat || 12.9716,
      longitude: geo.position?.lng || 77.5946
    }
    try {
      const outcome = await submitReport.mutateAsync({ payload, file })
      setResult(outcome)
      localStorage.removeItem('civicflowDraft')
      toast.success(outcome.offline ? t('toastQueued') : t('toastSubmitted'))
    } catch (e: any) {
      toast.error(e.message || t('toastError'))
    }
  }

  if (result) {
    if (!result.offline) {
      return (
        <div className="card grid gap-3 p-6">
          <h2 className="font-heading text-2xl font-black">{t('submittedTitle')}</h2>
          <p>{t('submittedBody', { id: result.report.id })}</p>
          {verification.status === 'verifying' && <p role="status">{t('verifying')}</p>}
          {verification.status === 'verified' && <p role="status" className="text-civic-success">{t('verified')}</p>}
          {verification.status === 'rejected' && <p role="alert" className="text-civic-critical">{t('rejected', { reason: verification.reason || '' })}</p>}
        </div>
      )
    }
    return (
      <div className="card p-6">
        <h2 className="font-heading text-2xl font-black">{t('offlineSavedTitle')}</h2>
        <p>{t('offlineSavedBody')}</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4">
      <div className="flex gap-2" role="tablist" aria-label="Report steps">
        {[1, 2, 3, 4].map(n => (
          <button key={n} role="tab" aria-selected={step === n} onClick={() => setStep(n)} className={`btn ${step === n ? 'btn-primary' : 'border border-slate-300'}`}>{t('step', { n })}</button>
        ))}
      </div>
      {step === 1 && (
        <section className="card grid gap-4 p-5">
          <h2 className="font-heading text-xl font-bold">{t('captureTitle')}</h2>
          <label className="btn border border-slate-300">
            <Camera size={18} aria-hidden="true" />{t('captureButton')}
            <input hidden type="file" accept="image/*,video/*" capture="environment" aria-label={t('captureButton')} onChange={e => e.target.files?.[0] && pick(e.target.files[0])} />
          </label>
          {preview && <img src={preview} className="max-h-80 rounded-lg object-cover" alt={t('capturePreviewAlt')} />}
        </section>
      )}
      {step === 2 && (
        <section className="card grid gap-4 p-5">
          <Button onClick={geo.capture}><MapPin size={18} aria-hidden="true" className="mr-2" />{t('useGps')}</Button>
          <Input
            placeholder={t('manualAddress')}
            aria-label={t('manualAddress')}
            onBlur={async e => {
              if (!e.target.value) return
              const u = `${import.meta.env.VITE_ORS_BASE_URL}/geocode/search?text=${encodeURIComponent(e.target.value)}&api_key=${import.meta.env.VITE_ORS_API_KEY}`
              const j = await fetch(u).then(r => r.json())
              const c = j.features?.[0]?.geometry?.coordinates
              if (c) geo.setPosition({ lng: c[0], lat: c[1] })
            }}
          />
          {geo.position && (
            <Suspense fallback={<div className="h-64 w-full animate-pulse rounded-lg bg-slate-100" />}>
              <IssueMap reports={[{ id: 'pin', title: 'Detected location', latitude: geo.position.lat, longitude: geo.position.lng, severity: 'LOW' }]} />
            </Suspense>
          )}
        </section>
      )}
      {step === 3 && (
        <section className="card grid gap-4 p-5">
          <Input placeholder={t('titlePlaceholder')} aria-label={t('titleLabel')} value={title} onChange={e => setTitle(e.target.value)} />
          <Select value={category} onValueChange={v => setCategory(v as (typeof CATEGORIES)[number])}>
            <SelectTrigger aria-label={t('categoryLabel')}><SelectValue /></SelectTrigger>
            <SelectContent>
              {CATEGORIES.map(c => <SelectItem key={c} value={c}>{t(`categories.${c}`)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Textarea className="min-h-36" maxLength={500} aria-label={t('descriptionLabel')} value={description} onChange={e => setDescription(e.target.value)} placeholder={t('descriptionPlaceholder')} />
          <Button variant="outline" onClick={speech.start} aria-pressed={speech.listening}>
            <Mic size={18} aria-hidden="true" className="mr-2" />{speech.listening ? t('listening') : t('voiceInput')}
          </Button>
        </section>
      )}
      {step === 4 && (
        <section className="card grid gap-4 p-5">
          <h2 className="font-heading text-xl font-bold">{t('reviewTitle')}</h2>
          <p>{t(`categories.${category}`)} at {geo.position?.lat?.toFixed(5)}, {geo.position?.lng?.toFixed(5)}</p>
          <p>{description}</p>
          {!isOnline && <p className="text-civic-warning" role="status">{t('offlineNotice')}</p>}
          <Button disabled={submitReport.isPending} onClick={submit}>
            <Send size={18} aria-hidden="true" className="mr-2" />{submitReport.isPending ? t('submitting') : t('submitButton')}
          </Button>
        </section>
      )}
    </div>
  )
}
