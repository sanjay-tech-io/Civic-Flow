'use client'
import { useEffect, useState } from 'react'
import dynamic from 'next/dynamic'
import { Camera, Navigation, Send } from 'lucide-react'
import { api, uploadFile } from '@/lib/api'
const IssueMap = dynamic(() => import('@/components/maps/IssueMap'), { ssr: false })

// Anti-fraud note: `capture="environment"` is the standard web mechanism for nudging mobile
// browsers to open the camera instead of the gallery picker - it is not a hard guarantee on
// every browser/OS (some still allow picking an existing file). The AI service's completion
// validation (GPS distance + before/after diff, see completion_validator.py) is the real
// backstop against a stale/reused photo, not this input alone.
export default function Page() {
  const [tasks, setTasks] = useState<any[]>([])
  const [notesById, setNotesById] = useState<Record<string, string>>({})
  const [fileById, setFileById] = useState<Record<string, File | null>>({})
  const [previewById, setPreviewById] = useState<Record<string, string>>({})
  const [submittingId, setSubmittingId] = useState<string | null>(null)
  const [errorById, setErrorById] = useState<Record<string, string>>({})

  function load() { api<any[]>('/tasks/worker/my').then(setTasks).catch(() => {}) }
  useEffect(() => { load() }, [])

  function pickAfterPhoto(taskId: string, f: File) {
    setFileById(prev => ({ ...prev, [taskId]: f }))
    setPreviewById(prev => ({ ...prev, [taskId]: URL.createObjectURL(f) }))
  }

  async function complete(taskId: string) {
    const file = fileById[taskId]
    if (!file) { setErrorById(prev => ({ ...prev, [taskId]: 'Take a live photo of the completed work before submitting.' })); return }
    setErrorById(prev => ({ ...prev, [taskId]: '' }))
    setSubmittingId(taskId)
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 10000 })
      )
      const uploaded = await uploadFile(file)
      await api(`/tasks/${taskId}/complete`, {
        method: 'POST',
        body: JSON.stringify({
          afterImageUrl: uploaded.url,
          completionNotes: notesById[taskId] || 'Resolved and verified on site.',
          workerLat: position.coords.latitude,
          workerLng: position.coords.longitude
        })
      })
      load()
    } catch (e: any) {
      setErrorById(prev => ({ ...prev, [taskId]: e.message || 'Could not capture your location - enable GPS and try again.' }))
    } finally {
      setSubmittingId(null)
    }
  }

  return (
    <div className="grid gap-5">
      <h1 className="font-heading text-3xl font-black">Worker Tasks</h1>
      <div className="grid gap-4 md:grid-cols-2">
        {tasks.map(t => (
          <article className="card grid gap-3 p-4" key={t.id}>
            <h2 className="font-heading text-xl font-bold">{t.report.title}</h2>
            <p>{t.report.description}</p>
            <span className="badge bg-civic-warning text-black">{t.report.severity}</span>
            {t.beforeImageUrl && (
              <div>
                <p className="text-sm text-slate-400">Citizen-submitted photo</p>
                <img src={t.beforeImageUrl} className="max-h-48 rounded-lg object-cover" alt="Before" />
              </div>
            )}
            <IssueMap reports={[{ id: t.id, title: t.report.title, latitude: t.report.latitude, longitude: t.report.longitude, severity: t.report.severity }]} />
            <a
              className="btn border border-slate-700"
              target="_blank"
              rel="noreferrer"
              href={`https://www.google.com/maps/dir/?api=1&destination=${t.report.latitude},${t.report.longitude}`}
            >
              <Navigation size={18} />Navigate
            </a>
            <label className="btn border border-slate-700">
              <Camera size={18} />{previewById[t.id] ? 'Retake live photo' : 'Take live photo'}
              <input hidden type="file" accept="image/*" capture="environment" onChange={e => e.target.files?.[0] && pickAfterPhoto(t.id, e.target.files[0])} />
            </label>
            {previewById[t.id] && <img src={previewById[t.id]} className="max-h-48 rounded-lg object-cover" alt="After (not yet submitted)" />}
            <textarea
              className="input"
              aria-label="Completion notes"
              value={notesById[t.id] ?? 'Resolved and verified on site.'}
              onChange={e => setNotesById(prev => ({ ...prev, [t.id]: e.target.value }))}
            />
            {errorById[t.id] && <p className="text-civic-critical" role="alert">{errorById[t.id]}</p>}
            <button className="btn btn-primary" disabled={submittingId === t.id} onClick={() => complete(t.id)}>
              <Send size={18} />{submittingId === t.id ? 'Submitting...' : 'Submit for Verification'}
            </button>
          </article>
        ))}
      </div>
    </div>
  )
}
