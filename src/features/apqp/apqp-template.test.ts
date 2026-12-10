import {expect,it} from 'vitest'
import {apqpErrorMessage,templateSchedule} from './apqp-template'

it('partitions the entire December window using relative phase weights',()=>{
  const phases=[2,1,1,1,1].map(weight=>({label:'phase',weight}))
  expect(templateSchedule(phases,'2026-12-09','2026-12-20')).toEqual([
    {start:'2026-12-09',end:'2026-12-11'},{start:'2026-12-12',end:'2026-12-13'},
    {start:'2026-12-14',end:'2026-12-15'},{start:'2026-12-16',end:'2026-12-17'},
    {start:'2026-12-18',end:'2026-12-20'},
  ])
  expect(()=>templateSchedule(phases,'2026-12-20','2026-12-09')).toThrow('apqp_dates_reversed')
  expect(()=>templateSchedule(phases,'2026-12-09','2026-12-12')).toThrow('apqp_dates_too_short')
})
it('keeps the backend owner refusal distinct from a date refusal in both languages',()=>{
  expect(apqpErrorMessage({message:'apqp_owner_out_of_scope'},false)).toContain('affecté au site')
  expect(apqpErrorMessage(new Error('apqp_dates_reversed'),true)).toContain('Start date')
})
