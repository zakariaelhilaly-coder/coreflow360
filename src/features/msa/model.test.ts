import { describe, expect, it } from 'vitest'
import { gateSchema, latestCalibration, simulate, type Instrument } from './model'

describe('MSA safety and simulation', () => {
  it('keeps zero variance and zero tolerance distinct from a numerical result', () => {
    expect(simulate(0,0,0,0)).toEqual({ gage: 0, study: null, tolerance: null, ndc: null })
    expect(simulate(3,4,12,60)).toEqual({ gage: 5, study: 500/13, tolerance: 50, ndc: 3 })
  })

  it('retains the most recent negative calibration and skips future events', () => {
    const instrument: Instrument = {
      id:'a', code:'a', type:'a', fabricant:null, resolution:null, unite:null, plage_min:null, plage_max:null,
      statut_operationnel:'disponible', etalonnage:[
        {id:'previous',date_effet:'2026-01-01',echeance:'2027-01-01',decision:'accepte'},
        {id:'positive',date_effet:'2026-02-01',echeance:'2027-01-01',decision:'accepte'},
        {id:'negative',date_effet:'2026-02-01',echeance:'2027-02-01',decision:'refuse'},
        {id:'future',date_effet:'2026-04-01',echeance:'2027-04-01',decision:'accepte'},
      ],
    }
    expect(latestCalibration(instrument, Date.parse('2026-03-01'))?.id).toBe('negative')
  })

  it('rejects an unknown gate decision', () => {
    expect(gateSchema.safeParse({ status: 'qualified', automatic:true }).success).toBe(false)
  })
})
