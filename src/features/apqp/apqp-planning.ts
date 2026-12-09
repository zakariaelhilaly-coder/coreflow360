import type { APQPPhase } from './apqp-service'

type Link = {avant:string;apres:string}
type Timing = {duration:number; earliest:number; slack:number; path:string[]}
const duration = (phase: APQPPhase) => (Date.parse(phase.echeance??'')-Date.parse(phase.debut??''))/86400000+1

export function planTimings(phases:APQPPhase[],links:Link[]) {
  const involved=new Set(links.flatMap(link=>[link.avant,link.apres]))
  const remaining=phases.filter(phase=>involved.has(phase.id))
  const timings=new Map<string,Timing>()
  if(remaining.length!==involved.size || remaining.some(phase=>!(duration(phase)>=1))) return {path:[],timings}
  while(remaining.length){
    const index=remaining.findIndex(phase=>links.filter(link=>link.apres===phase.id).every(link=>timings.has(link.avant)))
    if(index<0) return {path:[],timings:new Map<string,Timing>()}
    const [phase]=remaining.splice(index,1)
    const predecessor=links.filter(link=>link.apres===phase.id).map(link=>timings.get(link.avant)!)
      .sort((a,b)=>(b.earliest+b.duration)-(a.earliest+a.duration))[0]
    timings.set(phase.id,{duration:duration(phase),earliest:predecessor?predecessor.earliest+predecessor.duration:0,
      slack:0,path:[...(predecessor?.path??[]),phase.id]})
  }
  const last=[...timings.values()].sort((a,b)=>(b.earliest+b.duration)-(a.earliest+a.duration))[0]
  for(const [id,current] of [...timings].reverse()){
    const successors=links.filter(link=>link.avant===id).map(link=>timings.get(link.apres)!)
    const latestFinish=successors.length ? Math.min(...successors.map(item=>item.earliest+item.slack)) : last.earliest+last.duration
    current.slack=latestFinish-current.duration-current.earliest
  }
  return {path:last?.path??[],timings}
}

export function criticalPath(phases:APQPPhase[],links:Link[]) { return planTimings(phases,links).path }
