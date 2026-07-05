'use client'
import { useEffect } from 'react'; import { MapContainer, TileLayer, useMap } from 'react-leaflet'; import L from 'leaflet'; import 'leaflet.heat'
function Layer({points}:{points:[number,number,number][]}){ const map=useMap(); useEffect(()=>{ const layer=(L as any).heatLayer(points,{radius:28,blur:18,maxZoom:17}).addTo(map); return()=>{map.removeLayer(layer)} },[points,map]); return null }
export default function HeatMap({points=[]}:{points:[number,number,number][]}){ return <MapContainer center={[12.9716,77.5946]} zoom={13} className="h-[520px] w-full rounded-lg"><TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><Layer points={points}/></MapContainer> }
