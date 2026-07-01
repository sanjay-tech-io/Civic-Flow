export default function BeforeAfterViewer({ beforeUrl, afterUrl, beforeLabel = 'Before', afterLabel = 'After' }: { beforeUrl?: string | null; afterUrl?: string | null; beforeLabel?: string; afterLabel?: string }) {
  if (!beforeUrl && !afterUrl) return null
  return (
    <div className="grid grid-cols-2 gap-2" role="group" aria-label="Before and after comparison">
      <figure className="grid gap-1">
        <figcaption className="text-sm text-slate-400">{beforeLabel}</figcaption>
        {beforeUrl
          ? <img src={beforeUrl} alt={beforeLabel} className="h-40 w-full rounded-lg object-cover" />
          : <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-slate-700 text-sm text-slate-500">No image</div>}
      </figure>
      <figure className="grid gap-1">
        <figcaption className="text-sm text-slate-400">{afterLabel}</figcaption>
        {afterUrl
          ? <img src={afterUrl} alt={afterLabel} className="h-40 w-full rounded-lg object-cover" />
          : <div className="flex h-40 items-center justify-center rounded-lg border border-dashed border-slate-700 text-sm text-slate-500">Not yet submitted</div>}
      </figure>
    </div>
  )
}
