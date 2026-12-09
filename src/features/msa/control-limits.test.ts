import { expect, it } from 'vitest'
import { controlLimits } from './control-limits'

it('separates subgroup mean limits, range limits and unsupported sample sizes',()=>{
  const cells=[{mean:8,range:1},{mean:12,range:3}]
  expect(controlLimits(cells,3)?.mean[0]).toBeCloseTo(7.954)
  expect(controlLimits(cells,3)?.range).toEqual([0,2,5.148])
  expect(controlLimits(cells,11)).toBeNull()
  expect(controlLimits(cells.map(cell=>({...cell,range:0})),3)).toBeNull()
})
