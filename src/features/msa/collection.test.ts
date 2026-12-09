import { expect, it } from 'vitest'
import { drawPlan, readCsv, validateMeasurements } from './collection'

const a='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const b='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const header='part,operator,trial,value,result,reference,reason\r\n'

it('parses quoted cells and rejects duplicated measurement coordinates',()=>{
  const line=`"P,1",${a},1,12.25,,,"Correction ""A"""`
  const rows=readCsv(header+line)
  expect(validateMeasurements(rows,false)[0]).toMatchObject({part:'P,1',value:12.25,reason:'Correction "A"'})
  expect(()=>validateMeasurements(readCsv(header+line+'\n'+line),false)).toThrow('Duplicate')
  expect(()=>readCsv('"unfinished')).toThrow()
})

it('creates each coordinate exactly once in a randomized crossed plan',()=>{
  const rows=drawPlan(['A','B','C'],[a,b],2,()=>0)
  expect(rows).toHaveLength(12)
  expect(rows[0]).toEqual({part:'B',operator:a,trial:1})
  expect(new Set(rows.map(row=>JSON.stringify(row))).size).toBe(12)
})
