import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export default function OverviewCharts({counts,priorities,en}: {counts:{DFMEA:number; PFMEA:number}; priorities:('H'|'M'|'L'|null)[]; en:boolean}) {
  const types=Object.entries(counts).map(([name,value])=>({name,value}))
  const ap=[['H','#e63946'],['M','#976213'],['L','#26736c']].map(([key,color])=>({key,color,total:priorities.filter(v=>v===key).length}))
  return <div className="am-chart-split">
    <div role="img" aria-label={'DFMEA '+counts.DFMEA+', PFMEA '+counts.PFMEA}>
      <ResponsiveContainer width="100%" height={130}>
        <BarChart data={types} layout="vertical" margin={{left:0,right:18,top:0,bottom:0}}>
          <XAxis type="number" allowDecimals={false} hide/><YAxis type="category" dataKey="name" width={63} axisLine={false} tickLine={false} tick={{fill:'#344c67',fontSize:13}}/>
          <Tooltip cursor={{fill:'#eef3ef'}}/><Bar dataKey="value" name={en?'Studies':'Études'} radius={[0,5,5,0]} maxBarSize={21}>{types.map((row,index)=><Cell key={row.name} fill={index?'#4f7ea1':'#1f3a5f'}/>)}</Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    <div className="am-ap-summary"><h3>{en?'Action priority':'Priorité d’action'}</h3><ul>
      {ap.map(({key,color,total})=><li key={key}><span style={{backgroundColor:color}}/> {key}<strong>{total}</strong></li>)}
      <li><span/> {en?'Pending':'Non déterminée'}<strong>{priorities.filter(v=>v===null).length}</strong></li>
    </ul></div>
  </div>
}
