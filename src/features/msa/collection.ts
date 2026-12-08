import { z } from 'zod'
import type { Measurement } from './study-editor'

const text = (value:unknown) => value == null ? '' : (typeof value === 'string' || typeof value === 'number') ? String(value).trim() : null

export function readCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let inQuotes = false
  let closedQuote = false
  for (let i=0; i<text.length; i++) {
    const char=text[i]
    if (inQuotes) {
      if (char === '"' && text[i+1] === '"') { cell+='"'; i++ }
      else if (char === '"') { inQuotes=false; closedQuote=true }
      else cell+=char
      continue
    }
    if (char === '"' && cell === '' && !closedQuote) inQuotes=true
    else if ([',','\n','\r'].includes(char)) {
      row.push(cell)
      cell=''
      closedQuote=false
      if (char === ',') continue
      rows.push(row)
      row=[]
      if (char === '\r' && text[i+1] === '\n') i++
    } else {
      if (closedQuote || char === '"') throw new Error('Invalid CSV quoting')
      cell+=char
    }
  }
  if (inQuotes) throw new Error('Invalid CSV quoting')
  if (row.length || cell || closedQuote) rows.push([...row,cell])
  return rows
}

export function validateMeasurements(rows: unknown[][], nominal: boolean): Measurement[] {
  const [first,...rest]=rows
  const expected=['part','operator','trial','value','result','reference','reason']
  if (!first || first.length !== expected.length || expected.some((name,index) => text(first[index])?.toLowerCase() !== name)) {
    throw new Error('Invalid measurements header')
  }
  const entries=rest.filter(row => row.some(value => text(value) !== ''))
  if (!entries.length || entries.length>500) throw new Error('Invalid import length')
  const parsed=entries.map(row => {
    const [part,operator,trial,value,result,reference,reason]=Array.from({length:7},(_,i)=>text(row[i]))
    if ([part,operator,trial,value,result,reference,reason].includes(null) || row.length>7
      || !part || part.length>120 || !operator || !trial || !/^\d+$/.test(trial) || Number(trial)<1 || Number(trial)>50
      || (nominal ? !result || Boolean(value) : !value || !/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[-+]?\d+)?$/i.test(value) || Boolean(result))) {
      throw new Error('Invalid measurement')
    }
    const numeric = value ? Number(value) : null
    if (numeric !== null && !Number.isFinite(numeric)) throw new Error('Invalid measurement number')
    return {part,operator:z.uuid().parse(operator).toLowerCase(),trial:Number(trial),value:numeric,result:result||null,reference:reference||null,reason:reason||null}
  })
  if (new Set(parsed.map(item => JSON.stringify([item.part,item.operator,item.trial]))).size!==parsed.length) throw new Error('Duplicate coordinate')
  return parsed
}

export async function readMeasurements(file:File, nominal:boolean) {
  if (file.size > 1_000_000) throw new Error('File too large')
  if (file.name.toLowerCase().endsWith('.csv')) {
    return validateMeasurements(readCsv((await file.text()).replace(/^\uFEFF/,'')),nominal)
  }
  if (!file.name.toLowerCase().endsWith('.xlsx')) throw new Error('Unsupported file')
  const { Workbook }=await import('exceljs')
  const workbook=new Workbook()
  await workbook.xlsx.load(await file.arrayBuffer())
  const sheet=workbook.worksheets[0]
  if (!sheet || sheet.rowCount>501 || sheet.columnCount>7) throw new Error('Invalid worksheet dimensions')
  const rows:unknown[][]=[]
  sheet.eachRow({includeEmpty:true}, row => rows.push(Array.from({length:7},(_,i)=>row.getCell(i+1).value)))
  return validateMeasurements(rows,nominal)
}

export function drawPlan(pieces:string[], operators:string[], repeats:number, random:()=>number=Math.random) {
  const parts=[...new Set(pieces.map(piece=>piece.trim()).filter(Boolean))]
  const people=[...new Set(operators.map(operator=>z.uuid().parse(operator.trim()).toLowerCase()))]
  if (parts.length<2 || people.length<2 || repeats<2 || !Number.isInteger(repeats) || repeats>10
    || parts.length*people.length*repeats>500 || parts.some(part=>part.length>120)) throw new Error('Invalid crossed plan')
  const plan=Array.from({length:repeats},(_,index)=>people.flatMap(operator=>{
    const shuffled=[...parts]
    for(let i=shuffled.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1))
      ;[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]
    }
    return shuffled.map(part=>({part,operator,trial:index+1}))
  })).flat()
  return plan
}
