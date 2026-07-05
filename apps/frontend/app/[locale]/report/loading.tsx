import { Skeleton } from '@/components/ui/skeleton'

export default function Loading() {
  return (
    <div className="grid gap-5">
      <Skeleton className="h-9 w-64" />
      <div className="flex gap-2">
        {[1, 2, 3, 4].map(n => <Skeleton key={n} className="h-11 w-20" />)}
      </div>
      <div className="card grid gap-4 p-5">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    </div>
  )
}
