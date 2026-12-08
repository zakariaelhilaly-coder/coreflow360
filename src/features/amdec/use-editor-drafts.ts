import { useEffect, useLayoutEffect, useRef, useState } from 'react'

type FieldValue = {name:string;value:string;checked?:boolean}
const fields = (form:HTMLFormElement) => [...form.elements].filter(
  (item): item is HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement =>
    (item instanceof HTMLInputElement && !['file','button','submit'].includes(item.type) ||
    item instanceof HTMLTextAreaElement || item instanceof HTMLSelectElement) && Boolean(item.name),
)

export function useEditorDrafts(key:string) {
  const root=useRef<HTMLElement>(null)
  const drafts=useRef(new Map<string,FieldValue[]>())
  const [count,setCount]=useState(0)
  useLayoutEffect(()=>{
    const form=root.current?.querySelector<HTMLFormElement>('form[data-am-draft]')
    const saved=drafts.current.get(key)
    if(!form||!saved) return
    for(const element of fields(form)){
      const entry=saved.find(row=>row.name===element.name)
      if(!entry) continue
      element.value=entry.value
      if(element instanceof HTMLInputElement && entry.checked!==undefined) element.checked=entry.checked
    }
  },[key])
  useEffect(()=>{
    const prevent=(event:BeforeUnloadEvent)=>{
      if(!drafts.current.size) return
      event.preventDefault()
      event.returnValue=''
    }
    window.addEventListener('beforeunload',prevent)
    return ()=>window.removeEventListener('beforeunload',prevent)
  },[])
  return {root,count,capture:(target:EventTarget)=>{
    const form=target instanceof HTMLElement?target.closest<HTMLFormElement>('form[data-am-draft]'):null
    if(!form) return
    drafts.current.set(key,fields(form).map(element=>({name:element.name,value:element.value,
      checked:element instanceof HTMLInputElement&&element.type==='checkbox'?element.checked:undefined})))
    setCount(drafts.current.size)
  },forget:()=>{
    drafts.current.delete(key)
    setCount(drafts.current.size)
  }}
}
