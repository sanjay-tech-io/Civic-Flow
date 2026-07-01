'use client'
import { useEffect, useState } from 'react'
import imageCompression from 'browser-image-compression'
import { Camera, MapPin, Mic, Send } from 'lucide-react'
import { api, uploadFile } from '@/lib/api'
import { useGeolocation } from '@/hooks/useGeolocation'
import { useSpeechToText } from '@/hooks/useSpeechToText'
import { queueReport } from '@/lib/offlineQueue'
import dynamic from 'next/dynamic'
const IssueMap = dynamic(() => import('@/components/maps/IssueMap'), { ssr: false })
const cats = ['pothole', 'broken_streetlight', 'water_leak', 'fallen_tree', 'garbage_overflow', 'exposed_wire', 'damaged_footpath', 'other']

export default function ReportForm() {
  const [step, setStep] = useState(1)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [category, setCategory] = useState(cats[0])
  const [description, setDescription] = useState('')
  const [title, setTitle] = useState('')
  const [done, setDone] = useState<any>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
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

  async function pick(f: File) {
    const compressed = f.type.startsWith('image/') ? await imageCompression(f, { maxSizeMB: 1, maxWidthOrHeight: 1600 }) : f
    setFile(compressed)
    setPreview(URL.createObjectURL(compressed))
    localStorage.setItem('civicflowDraft', '1')
  }

  function reportPayload() {
    return {
      title: title || category.replace('_', ' '),
      description,
      issueCategory: category,
      latitude: geo.position?.lat || 12.9716,
      longitude: geo.position?.lng || 77.5946
    }
  }

  async function queueOffline() {
    await queueReport({ ...reportPayload(), file, fileName: file?.name || 'capture.jpg', fileType: file?.type || 'image/jpeg' })
    setDone({ id: 'queued-offline', offline: true })
    localStorage.removeItem('civicflowDraft')
  }

  async function submit() {
    setError('')
    setSubmitting(true)
    try {
      if (!navigator.onLine) { await queueOffline(); return }
      const uploaded = file ? await uploadFile(file) : null
      const report = await api('/reports/create', { method: 'POST', body: JSON.stringify({ ...reportPayload(), mediaUrl: uploaded?.url, mediaType: uploaded?.mediaType }) })
      setDone(report)
      localStorage.removeItem('civicflowDraft')
    } catch (e: any) {
      // A thrown TypeError means fetch itself failed (DNS/offline/CORS) rather than the
      // server responding with an error status - that's the case worth queuing for later.
      if (e instanceof TypeError) await queueOffline()
      else setError(e.message || 'Could not submit report - check your connection and try again.')
    } finally {
      setSubmitting(false)
    }
  }

  if (done) {
    return (
      <div className="card p-6">
        <h2 className="font-heading text-2xl font-black">{done.offline ? 'Saved offline' : 'Report submitted'}</h2>
        <p>{done.offline
          ? "You're offline - this report is saved on your device and will submit automatically once you're back online."
          : `Your report ID is ${done.id}. Your report is being verified by AI.`}</p>
      </div>
    )
  }

  return (
    <div className="grid gap-4">
      <div className="flex gap-2" role="tablist" aria-label="Report steps">
        {[1, 2, 3, 4].map(n => (
          <button key={n} role="tab" aria-selected={step === n} onClick={() => setStep(n)} className={`btn ${step === n ? 'btn-primary' : 'border border-slate-700'}`}>Step {n}</button>
        ))}
      </div>
      {step === 1 && (
        <section className="card grid gap-4 p-5">
          <h2 className="font-heading text-xl font-bold">Capture Media</h2>
          <label className="btn border border-slate-700">
            <Camera size={18} />Upload or capture
            <input hidden type="file" accept="image/*,video/*" capture="environment" aria-label="Capture or upload photo/video of the issue" onChange={e => e.target.files?.[0] && pick(e.target.files[0])} />
          </label>
          {preview && <img src={preview} className="max-h-80 rounded-lg object-cover" alt="Issue preview" />}
        </section>
      )}
      {step === 2 && (
        <section className="card grid gap-4 p-5">
          <button className="btn btn-primary" onClick={geo.capture}><MapPin size={18} />Use GPS</button>
          <input
            className="input"
            placeholder="Manual address search"
            aria-label="Search for an address if GPS is unavailable"
            onBlur={async e => {
              if (!e.target.value) return
              const u = `${process.env.NEXT_PUBLIC_ORS_BASE_URL}/geocode/search?text=${encodeURIComponent(e.target.value)}&api_key=${process.env.NEXT_PUBLIC_ORS_API_KEY}`
              const j = await fetch(u).then(r => r.json())
              const c = j.features?.[0]?.geometry?.coordinates
              if (c) geo.setPosition({ lng: c[0], lat: c[1] })
            }}
          />
          {geo.position && <IssueMap reports={[{ id: 'pin', title: 'Detected location', latitude: geo.position.lat, longitude: geo.position.lng, severity: 'LOW' }]} />}
        </section>
      )}
      {step === 3 && (
        <section className="card grid gap-4 p-5">
          <input className="input" placeholder="Short title" aria-label="Short title for the issue" value={title} onChange={e => setTitle(e.target.value)} />
          <select className="input" aria-label="Issue category" value={category} onChange={e => setCategory(e.target.value)}>
            {cats.map(c => <option key={c}>{c}</option>)}
          </select>
          <textarea className="input min-h-36" maxLength={500} aria-label="Describe the issue" value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe the issue" />
          <button className="btn border border-slate-700" onClick={speech.start} aria-pressed={speech.listening}>
            <Mic size={18} />{speech.listening ? 'Listening' : 'Voice input'}
          </button>
        </section>
      )}
      {step === 4 && (
        <section className="card grid gap-4 p-5">
          <h2 className="font-heading text-xl font-bold">Review</h2>
          <p>{category} at {geo.position?.lat?.toFixed(5)}, {geo.position?.lng?.toFixed(5)}</p>
          <p>{description}</p>
          {!isOnline && <p className="text-civic-warning" role="status">You're offline - this will be saved on your device and submitted automatically once you reconnect.</p>}
          {error && <p className="text-civic-critical" role="alert">{error}</p>}
          <button className="btn btn-primary" disabled={submitting} onClick={submit}>
            <Send size={18} />{submitting ? 'Submitting...' : 'Submit for AI verification'}
          </button>
        </section>
      )}
    </div>
  )
}
