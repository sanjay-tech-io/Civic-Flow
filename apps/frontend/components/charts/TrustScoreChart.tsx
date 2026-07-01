'use client'
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts'
export default function TrustScoreChart({data=[{week:'W1',score:40},{week:'W2',score:65},{week:'W3',score:92}]}:{data?:any[]}){ return <ResponsiveContainer width="100%" height={220}><LineChart data={data}><XAxis dataKey="week"/><YAxis/><Tooltip/><Line dataKey="score" stroke="#0EA5E9" strokeWidth={3}/></LineChart></ResponsiveContainer> }
