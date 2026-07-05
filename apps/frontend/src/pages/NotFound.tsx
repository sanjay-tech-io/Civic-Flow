import LocaleLink from '@/components/LocaleLink'

// Combines the two Next-era not-found variants (root vs. locale-scoped) into one - a Vite SPA
// has no server-rendered root/locale layout split to mirror, so both "path doesn't match any
// route" and "locale segment invalid" render this same component.
export default function NotFound() {
  return (
    <div className="card mx-auto grid max-w-md gap-4 p-6 text-center">
      <h1 className="font-heading text-2xl font-black">Page not found</h1>
      <p>The page you're looking for doesn't exist.</p>
      <LocaleLink to="/" className="btn btn-primary mx-auto">Go home</LocaleLink>
    </div>
  )
}
