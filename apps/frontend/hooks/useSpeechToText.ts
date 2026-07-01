'use client'
import { useState } from 'react'
export function useSpeechToText() { const [text,setText]=useState(''); const [listening,setListening]=useState(false); function start(){ const Any=window as any; const Speech=Any.SpeechRecognition||Any.webkitSpeechRecognition; if(!Speech) return; const r=new Speech(); r.lang='en-IN'; r.onstart=()=>setListening(true); r.onend=()=>setListening(false); r.onresult=(e:any)=>setText(e.results[0][0].transcript); r.start() } return { text, listening, start, setText } }
