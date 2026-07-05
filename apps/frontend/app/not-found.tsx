// Catches requests that don't even match a locale prefix (e.g. a stray asset path). Rendered
// inside app/layout.tsx's <html>/<body> like any other page under the true root layout.
export default function GlobalNotFound() {
  return (
    <div className="card mx-auto grid max-w-md gap-4 p-6 text-center">
      <h1 className="font-heading text-2xl font-black">Page not found</h1>
      <p>The page you're looking for doesn't exist.</p>
      <a href="/en" className="btn btn-primary mx-auto">Go home</a>
    </div>
  )
}
