import type { Config } from 'tailwindcss'
const config: Config = { darkMode: 'class', content: ['./app/**/*.{ts,tsx}','./components/**/*.{ts,tsx}'], theme: { extend: { fontFamily: { heading: ['Sora','sans-serif'], body: ['DM Sans','sans-serif'] }, colors: { civic: { bg:'#0F172A', panel:'#111827', primary:'#0EA5E9', success:'#22C55E', warning:'#F59E0B', critical:'#EF4444', emergency:'#A855F7' } } } }, plugins: [] }
export default config
