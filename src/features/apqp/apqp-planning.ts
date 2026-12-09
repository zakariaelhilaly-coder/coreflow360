import type { APQPPhase } from './apqp-service'

const days = (from: string, to: string) => (Date.parse(to)-Date.parse(from))/86400000+1

export function criticalPath(phases: APQPPhase[], links: {avant:string;apres:string}[]) {
  if(!links.length) return []
  const involved=new Set(links.flatMap(link=>[link.avant,link.apres]))
  const scheduled=phases.filter(p=>involved.has(p.id))
  if(scheduled.length!==involved.size || scheduled.some(p=>!p.debut || !p.echeance || days(p.debut,p.echeance)<1)) return []
  const remaining=[...scheduled]
  const paths=new Map<string,{duration:number; path:string[]}>()
  while(remaining.length){
    const index=remaining.findIndex(p=>links.filter(link=>link.apres===p.id).every(link=>paths.has(link.avant)))
    if(index<0) return []
    const [phase]=remaining.splice(index,1)
    const before=links.filter(link=>link.apres===phase.id).map(link=>paths.get(link.avant)!)
      .sort((a,b)=>b.duration-a.duration)[0]
    paths.set(phase.id,{duration:(before?.duration??0)+days(phase.debut!,phase.echeance!),path:[...(before?.path??[]),phase.id]})
  }
  return [...paths.values()].sort((a,b)=>b.duration-a.duration)[0]?.path??[]
}
