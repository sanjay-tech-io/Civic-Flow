import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="card mx-auto grid max-w-md gap-4 p-6 text-center">
      <h1 className="font-heading text-2xl font-black">Page not found</h1>
      <p>The page you're looking for doesn't exist.</p>
      <Link href="/" className="btn btn-primary mx-auto">Go home</Link>
    </div>
  )
}
