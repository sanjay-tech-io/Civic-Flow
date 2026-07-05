'use client'
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'; import L from 'leaflet'
type Report={id:string;title?:string;latitude:number;longitude:number;severity:string;status?:string}
const colors:any={LOW:'#22C55E',MEDIUM:'#F59E0B',HIGH:'#FB923C',CRITICAL:'#EF4444',EMERGENCY:'#A855F7'}
function icon(sev:string){ return L.divIcon({ className:'', html:`<span style="display:block;width:18px;height:18px;border-radius:50%;background:${colors[sev]||'#0EA5E9'};border:3px solid white"></span>` }) }
export default function IssueMap({reports=[]}:{reports:Report[]}){ const center: [number,number]=reports[0]?[reports[0].latitude,reports[0].longitude]:[12.9716,77.5946]; return <MapContainer center={center} zoom={13} className="h-[420px] w-full rounded-lg"><TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/>{reports.map(r=><Marker key={r.id} position={[r.latitude,r.longitude]} icon={icon(r.severity)}><Popup><b>{r.title}</b><br/>{r.severity} - {r.status}</Popup></Marker>)}</MapContainer> }
