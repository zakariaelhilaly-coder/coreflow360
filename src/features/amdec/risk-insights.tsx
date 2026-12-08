import { useState } from 'react'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { RiskRow } from './risk-grid'

export default function RiskInsights({rows,en,onSelect}:{rows:RiskRow[];en:boolean;onSelect:(id:string)=>void}) {
  const [view,setView]=useState<'ratings'|'operation'|'priority'|'comparison'>('ratings')
  const labels=en?['RPN distribution','Operations','AP distribution','Before / after']:['Distribution NPR','Opérations','Répartition AP','Avant / après']
  const values=[10,9,8,7,6,5,4,3,2,1]
  const distribution: {label:string;n:number|null;residual?:number|null}[]=view==='comparison'?rows.filter(row=>row.after!==null).map(row=>({label:row.risk.mode,n:row.rpn,residual:row.after}))
    :view==='operation'?[...new Set(rows.map(row=>row.group))].map(label=>({label,n:rows.filter(row=>row.group===label).length}))
    :view==='priority'?['H','M','L','—'].map(label=>({label,n:rows.filter(row=>(row.ap??'—')===label).length}))
    :[[1,50],[51,100],[101,200],[201,400],[401,1000]].map(([lo,hi])=>({label:lo+'–'+hi,n:rows.filter(row=>row.rpn&&row.rpn>=lo&&row.rpn<=hi).length}))
  return <div className="am-risk-insights">
    <section className="am-analysis-panel">
      <h3>{en?'Severity × occurrence':'Gravité × occurrence'}</h3>
      <div className="am-matrix" aria-label={en?'Severity by occurrence':'Gravité par occurrence'}>
        <span>S / O</span>{[...values].reverse().map(v=><span key={v}>{v}</span>)}
        {values.flatMap(s=>[<span key={'s'+s}>{s}</span>,...[...values].reverse().map(o=>{
          const cell=rows.filter(row=>row.risk.ratings.s===s&&row.risk.ratings.o===o)
          return cell.length?<button type="button" className="am-matrix-filled" key={s+':'+o} aria-label={'S '+s+', O '+o+' · '+cell.length}
            onClick={()=>onSelect(cell[0].risk.id)}>{cell.length}</button>:<span className="am-matrix-cell" key={s+':'+o}/>
        })])}
      </div>
      <small>{en?'S/O distribution; AP is assigned by the validated grid.':'Distribution S/O. L’AP provient de la grille validée.'}</small>
    </section>
    <section className="am-analysis-panel">
      <label><span>{en?'Analysis view':'Vue d’analyse'}</span><select value={view} onChange={event=>setView(event.target.value as typeof view)}>
        {(['ratings','operation','priority','comparison'] as const).map((key,index)=><option key={key} value={key}>{labels[index]}</option>)}</select></label>
      <ResponsiveContainer width="100%" height={210}>
        <BarChart data={distribution} margin={{top:12,right:8,left:0,bottom:8}}>
          <CartesianGrid vertical={false} stroke="#e2eae8"/><XAxis dataKey="label" tick={{fontSize:11}} interval={0}/><YAxis allowDecimals={false} width={32}/>
          <Tooltip/><Bar dataKey="n" name={view==='comparison'?(en?'Before':'Avant'):(en?'Risks':'Risques')} fill="#4f7ea1" radius={[4,4,0,0]} maxBarSize={36}/>{view==='comparison'&&<Bar dataKey="residual" name={en?'After':'Après'} fill="#28786c" maxBarSize={36}/>}
        </BarChart>
      </ResponsiveContainer>
    </section>
  </div>
}
