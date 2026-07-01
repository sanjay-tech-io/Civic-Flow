'use client'
import { useState } from 'react'
export function useGeolocation() { const [position,setPosition]=useState<{lat:number,lng:number}|null>(null); const [error,setError]=useState(''); function capture(){ navigator.geolocation.getCurrentPosition(p=>setPosition({lat:p.coords.latitude,lng:p.coords.longitude}),e=>setError(e.message),{enableHighAccuracy:true}) } return { position, error, capture, setPosition } }
