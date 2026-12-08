import { useMemo, useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUp, CircleAlert, Pencil } from 'lucide-react'
import type { Risk } from './model'

export type RiskRow = { risk: Risk; ap: 'H'|'M'|'L'|null; rpn: number|null; after:number|null; group: string }
type EditableKey = 'effect'|'cause'
type Key = 'mode'|EditableKey|'rpn'|'ap'

export function RiskGrid({ rows, en, selected, onSelect, onEdit }: {rows:RiskRow[];en:boolean;selected:string;onSelect:(id:string)=>void;onEdit?:(id:string,key:EditableKey,value:string)=>Promise<boolean>}) {
  const [sort,setSort]=useState<{key:Key; ascending:boolean}>({key:'mode',ascending:true})
  const [byGroup,setByGroup]=useState(false)
  const [width,setWidth]=useState(220)
  const [cell,setCell]=useState<{id:string;field:EditableKey;value:string}>()
  const headers: [Key,string][]=[['mode',en?'Failure mode':'Mode de défaillance'],['effect',en?'Effect':'Effet'],
    ['cause',en?'Cause':'Cause'],['rpn',en?'RPN':'NPR'],['ap','AP']]
  const sorted=useMemo(()=>[...rows].sort((a,b)=>{
    const key=sort.key
    const direction=sort.ascending?1:-1
    return direction*(key==='rpn'?(a.rpn??0)-(b.rpn??0):
      key==='ap'?(a.ap??'Z').localeCompare(b.ap??'Z'):a.risk[key].localeCompare(b.risk[key]))
  }),[rows,sort])
  const groups=byGroup?[...new Set(sorted.map(row=>row.group))].map(group=>[group,sorted.filter(row=>row.group===group)] as const):[['',sorted] as const]
  const active=rows.find(row=>row.risk.id===selected)
  const toggle=(key:Key)=>setSort(previous=>({key,ascending:previous.key===key?!previous.ascending:true}))
  const priority=(row:RiskRow)=><span className={'am-priority '+(row.ap??'pending')}>{row.ap??(en?'Pending':'À coter')}</span>
  function renderCell(row:RiskRow,field:EditableKey) {
    const value=row.risk[field]
    const label=(field==='effect'?(en?'Effect':'Effet'):(en?'Cause':'Cause'))+' · '+row.risk.mode
    if(cell?.id===row.risk.id && cell.field===field) return <form onSubmit={event=>{
      event.preventDefault()
      if(onEdit)void onEdit(cell.id,cell.field,cell.value).then(saved=>{if(saved)setCell(undefined)})
    }}><input className="am-inline-edit" aria-label={label} required maxLength={200} value={cell.value}
      onChange={event=>setCell({...cell,value:event.target.value})}
      onKeyDown={event=>{if(event.key==='Escape')setCell(undefined)}}/><button type="submit">{en?'Save':'Enregistrer'}</button></form>
    return onEdit?<button className="am-cell-edit" aria-label={(en?'Edit ':'Modifier ')+label}
      onClick={()=>setCell({id:row.risk.id,field,value})}>{value}<Pencil size={12} aria-hidden="true"/></button>:value
  }
  if(!rows.length) return <div className="am-empty"><CircleAlert size={23}/><p>{en?'No risks match this selection.':'Aucun risque dans cette sélection.'}</p></div>
  return <>
    <div className="am-actions am-risk-controls">
      <label><span>{en?'Grouping':'Regroupement'}</span><select value={byGroup?'group':''} onChange={event=>setByGroup(!!event.target.value)}>
        <option value="">{en?'None':'Aucun'}</option><option value="group">{en?'Operation / structure':'Opération / structure'}</option>
      </select></label>
      <label className="am-column-size"><span>{en?'Mode column width':'Largeur de la colonne mode'}</span>
        <input type="range" min={145} max={345} step={10} value={width} onChange={event=>setWidth(Number(event.target.value))}/></label>
    </div>
    <div className="am-risk-main" data-detail={Boolean(active)}><div className="am-table am-risk-table" tabIndex={0} aria-label={en?'Risk table':'Tableau des risques'}><table>
      <thead><tr>{headers.map(([key,label])=><th key={key} aria-sort={sort.key===key?(sort.ascending?'ascending':'descending'):'none'}
        style={key==='mode'?{width,minWidth:width}:undefined}><button onClick={()=>toggle(key)}>{label}
          {sort.key===key&&(sort.ascending?<ArrowUp size={13}/>:<ArrowDown size={13}/>)}</button></th>)}<th>S/O/D</th><th>{en?'Controls':'Contrôles'}</th></tr></thead>
      {groups.map(([group,list])=><tbody key={group}>
        {group&&<tr className="am-group"><th colSpan={7} scope="rowgroup">{group}</th></tr>}
        {list.map(row=><tr key={row.risk.id} data-selected={selected===row.risk.id}>
          <td><button aria-pressed={selected===row.risk.id} onClick={()=>onSelect(row.risk.id)}>{row.risk.mode}<ArrowRight size={13}/></button></td>
          <td>{renderCell(row,'effect')}</td><td>{renderCell(row,'cause')}</td><td className="am-number">{row.rpn}</td><td>{priority(row)}</td>
          <td className="am-number">{row.risk.ratings.s}/{row.risk.ratings.o}/{row.risk.ratings.d}</td>
          <td>{[row.risk.prevention,row.risk.detection].filter(Boolean).length}/2</td>
        </tr>)}
      </tbody>)}
    </table></div>
    <ul className="am-risk-cards">{groups.map(([group,list])=><li key={group}>{group&&<h3>{group}</h3>}<ul>{list.map(row=><li key={row.risk.id}>
      <button onClick={()=>onSelect(row.risk.id)} aria-pressed={selected===row.risk.id}>
        <strong>{row.risk.mode}</strong><span>{row.risk.effect}</span>
        <span>{priority(row)} <span className="am-muted">{en?'RPN':'NPR'} {row.rpn}</span></span>
      </button></li>)}</ul></li>)}</ul>
    {active&&<aside className="am-selection" aria-label={en?'Risk details':'Détail du risque'}><strong>{active.risk.mode}</strong>
      <dl><div><dt>{en?'Prevention':'Prévention'}</dt><dd>{active.risk.prevention||'—'}</dd></div>
        <div><dt>{en?'Detection':'Détection'}</dt><dd>{active.risk.detection||'—'}</dd></div><div><dt>{en?'RPN before / after':'NPR avant / après'}</dt><dd>{active.rpn??'—'} → {active.after??'—'}</dd></div></dl></aside>}</div>
  </>
}
