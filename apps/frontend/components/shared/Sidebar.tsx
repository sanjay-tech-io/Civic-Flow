import Link from 'next/link'
export default function Sidebar(){ const links=['citizen','municipal','worker','admin']; return <aside className="card p-3"><div className="grid gap-2">{links.map(x=><Link key={x} href={`/dashboard/${x}`} className="rounded-md px-3 py-2 capitalize hover:bg-slate-800">{x}</Link>)}</div></aside> }
