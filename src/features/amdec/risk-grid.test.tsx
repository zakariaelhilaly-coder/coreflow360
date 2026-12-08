import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { demoStudies } from './demo'
import { RiskGrid, type RiskRow } from './risk-grid'

it('sorts numeric scores, exposes row selection and groups risks by operation', () => {
  const [first, second] = demoStudies[0].versions[0].content.risks
  const rows: RiskRow[] = [
    {risk:first,ap:null,rpn:160,after:null,group:'Tournage'},
    {risk:second,ap:'H',rpn:80,after:24,group:'Montage'},
  ]
  const select=vi.fn()
  render(<RiskGrid en rows={rows} selected="" onSelect={select}/>)
  const table=within(screen.getByRole('table'))
  fireEvent.click(table.getByRole('button',{name:'RPN'}))
  expect(table.getAllByRole('row')[1].textContent).toContain(second.mode)
  fireEvent.click(table.getByRole('button',{name:second.mode}))
  expect(select).toHaveBeenCalledWith(second.id)
  fireEvent.change(screen.getByRole('combobox',{name:'Grouping'}),{target:{value:'group'}})
  expect(table.getByRole('rowheader',{name:'Montage'})).toBeDefined()
})
