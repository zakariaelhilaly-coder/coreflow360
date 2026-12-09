import { useId, useState } from 'react'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { z } from 'zod'
import { Interpretation } from './interpretation'
import { controlLimits } from './control-limits'

const point=z.object({part:z.string(),operator:z.string(),mean:z.number(),range:z.number()})
const component=z.object({variance:z.number(),contributionPct:z.number().nullable(),studyVariationPct:z.number().nullable(),tolerancePct:z.number().nullable()})
const variable=z.object({points:z.array(point),design:z.array(z.number()).optional(),components:z.record(z.string(),component),ndc:z.number().nullable()})
const agreement=z.object({agreement:z.number(),kappa:z.number().nullable(),labels:z.array(z.string()),confusion:z.array(z.array(z.number())),falsePositives:z.number().optional(),falseNegatives:z.number().optional()})
const attribute=z.object({fleissKappa:z.number().nullable(),reference:agreement.nullable(),
  between:z.array(agreement.extend({operators:z.array(z.string())})),within:z.array(z.object({operator:z.string(),pairs:z.array(agreement)}))})
const complementary=z.union([
  z.object({method:z.literal('biais'),bias:z.number(),confidence95:z.array(z.number()).nullable()}),
  z.object({method:z.literal('linearite'),slope:z.number(),intercept:z.number(),slopeConfidence95:z.array(z.number())}),
  z.object({method:z.literal('stabilite'),center:z.number(),limits:z.array(z.number()).nullable()}),
])
const colors=['#1F3A5F','#4F7EA1','#E63946','#507a69','#835d93','#8b642c']
const names={
  repeatability:['Répétabilité','Repeatability'],operator:['Opérateur','Operator'],interaction:['Interaction','Interaction'],
  part:['Pièce','Part'],reproducibility:['Reproductibilité','Reproducibility'],gage:['Système R&R','Gage R&R'],total:['Total','Total'],
} as const

export function StudyCharts({data,en}:{data:unknown;en?:boolean}) {
  const id=useId()
  const [active,setActive]=useState('')
  const l=(fr:string,english:string)=>en ? english : fr
  const fmt=(value:number|null|undefined)=>value==null ? '—' : new Intl.NumberFormat(en?'en':'fr',{maximumSignificantDigits:5}).format(value)
  const result=variable.safeParse(data)
  const nominal=attribute.safeParse(data)
  const other=complementary.safeParse(data)
  if(!result.success && !nominal.success && !other.success) return null
  if(nominal.success){
    const {fleissKappa,reference,between,within}=nominal.data
    const comparisons=[...within.map((item,i)=>({name:`${l('Intra','Within')} ${i+1}`,...item.pairs[0]})),
      ...between.map((item,i)=>({name:`${l('Paire','Pair')} ${i+1}`,...item}))]
    return <section>
      <h3>{l('Accord attribut','Attribute agreement')}</h3>
      <p>κ Fleiss · {fmt(fleissKappa)}</p>
      <div className="msa-chart"><ResponsiveContainer initialDimension={{width:550,height:240}}>
        <BarChart data={comparisons.map(item=>({...item,percent:100*item.agreement}))}>
          <CartesianGrid vertical={false}/><XAxis dataKey="name"/><YAxis domain={[0,100]}/><Tooltip/>
          <Bar dataKey="percent" fill={colors[1]} name={l('Accord (%)','Agreement (%)')}/>
        </BarChart>
      </ResponsiveContainer></div>
      {reference && <><h3>{l('Matrice de confusion','Confusion matrix')}</h3><p>κ · {fmt(reference.kappa)} · {l('Accord','Agreement')} {fmt(100*reference.agreement)} %</p>
        <div className="msa-table"><table><thead><tr><th>{l('Référence / observé','Reference / observed')}</th>
          {reference.labels.map(label=><th key={label}>{label}</th>)}</tr></thead>
          <tbody>{reference.confusion.map((row,i)=><tr key={reference.labels[i]}><th>{reference.labels[i]}</th>
            {row.map((value,j)=><td key={reference.labels[j]}>{value}</td>)}</tr>)}</tbody></table></div>
        {reference.falsePositives !== undefined && <p>{l('Faux positifs','False positives')} {reference.falsePositives} · {l('Faux négatifs','False negatives')} {reference.falseNegatives}</p>}
      </>}
    </section>
  }
  if(other.success){
    const value=other.data
    const band=(items:number[]|null)=>items?.map(fmt).join(' – ') ?? '—'
    return <section><h3>{l('Résultats de l’analyse','Analysis results')}</h3>
      {value.method==='biais' && <p>{l('Biais','Bias')} {fmt(value.bias)} · IC 95 % {band(value.confidence95)}</p>}
      {value.method==='linearite' && <p>{l('Pente','Slope')} {fmt(value.slope)} · IC 95 % {band(value.slopeConfidence95)} · {l('Ordonnée','Intercept')} {fmt(value.intercept)}</p>}
      {value.method==='stabilite' && <p>{l('Moyenne','Center')} {fmt(value.center)} · {l('Limites individuelles','Individuals limits')} {band(value.limits)}</p>}
    </section>
  }
  if(!result.success) return null
  const points=result.data.points
  const people=[...new Set(points.map(item=>item.operator))]
  const selected=people.includes(active)?active:people[0]
  const byOperator=points.filter(item=>item.operator===selected)
  const limits=controlLimits(byOperator,result.data.design?.[2] ?? 0)
  const index=new Map(people.map((name,i)=>[name,`series${i}`]))
  const grouped=new Map<string,Record<string,string|number>>()
  for(const row of points){
    const group=grouped.get(row.part)??{part:row.part}
    group[index.get(row.operator)!]=row.mean
    grouped.set(row.part,group)
  }
  const displayPerson=(name:string)=>name.length>16 ? name.slice(0,8)+'…' : name
  return <section>
    <h3>{l('Composantes et dispersion','Components and dispersion')}</h3>
    <div className="msa-table"><table><thead><tr><th>{l('Composante','Component')}</th><th>{l('Variance','Variance')}</th>
      <th>{l('% contribution','% contribution')}</th><th>{l('% variation d’étude','% study variation')}</th><th>{l('% tolérance','% tolerance')}</th></tr></thead>
      <tbody>{Object.entries(result.data.components).map(([name,item])=><tr key={name}><th scope="row">{names[name as keyof typeof names]?.[en?1:0]??name}</th>
        <td>{fmt(item.variance)}</td><td>{fmt(item.contributionPct)}</td><td>{fmt(item.studyVariationPct)}</td><td>{fmt(item.tolerancePct)}</td></tr>)}</tbody></table></div>
    <h3>{l('Interactions pièce × opérateur','Part × operator interactions')}</h3>
    <div className="msa-chart"><ResponsiveContainer initialDimension={{width:550,height:240}}>
      <LineChart data={[...grouped.values()]}><CartesianGrid vertical={false}/><XAxis dataKey="part"/><YAxis domain={['auto','auto']}/><Tooltip/>
        {people.slice(0,12).map((name,i)=><Line key={name} dataKey={index.get(name)!} name={displayPerson(name)}
          stroke={colors[i%colors.length]} dot={false} isAnimationActive={false}/>)}
      </LineChart>
    </ResponsiveContainer></div>
    <label htmlFor={id}>{l('Opérateur · moyennes et étendues observées','Operator · observed subgroup means and ranges')}</label>
    <select id={id} value={selected} onChange={event=>setActive(event.target.value)}>{people.map(name=><option key={name} value={name}>{displayPerson(name)}</option>)}</select>
    {(['mean','range'] as const).map(metric=><div key={metric}>
      <h3>{metric==='mean' ? l('Carte X̄','X̄ chart') : l('Carte R','R chart')}</h3>
      <div className="msa-chart"><ResponsiveContainer initialDimension={{width:550,height:240}}>
        <LineChart data={byOperator}><XAxis dataKey="part"/><YAxis domain={['auto','auto']}/><Tooltip/>
          <CartesianGrid vertical={false}/>
          {limits?.[metric].map((value,i)=><ReferenceLine key={i} y={value} ifOverflow="extendDomain"
            stroke={i===1 ? colors[1]:colors[2]} strokeDasharray={i===1 ? '4 3':'6 3'}/>)}
          <Line dataKey={metric} name={metric==='mean' ? l('Moyenne','Mean'):l('Étendue','Range')}
            stroke={colors[0]} dot={false} isAnimationActive={false}/>
        </LineChart>
      </ResponsiveContainer></div>
    </div>)}
    <p>{limits
      ? l('Limites diagnostiques à 3σ calculées sur les répétitions par pièce. Les cartes décrivent le système de mesure sur ce plan.', 'Diagnostic 3σ limits computed across repeat observations per part. The charts characterize the measurement system in this design.')
      : l('Limites non estimables pour ces données ou cette taille de sous-groupe.', 'Limits unavailable for these observations or subgroup size.')}</p>
    <Interpretation data={data} en={en}/>
  </section>
}
