import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MetrologyCenter } from '@/features/msa/metrology-center'
import { latestCalibration, type GateInput, type Instrument, type NewInstrument } from '@/features/msa/model'
import result from './analysis.json'

const now = Date.parse('2026-12-08T12:00:00Z')
const revision = 'REV-ALÉSAGE-03'
const units: Instrument[] = [
  { id:'mic', code:'MIC-014', type:'Micromètre digital', fabricant:'Atelier fictif', resolution:0.001, unite:'mm',
    plage_min:0, plage_max:25, statut_operationnel:'disponible',
    etalonnage:[{ id:'CAL-014-26',date_effet:'2026-02-01T00:00:00Z',echeance:'2027-02-01T00:00:00Z',decision:'accepte' }] },
  { id:'comp', code:'CMP-008', type:'Comparateur axial', fabricant:'Atelier fictif', resolution:0.01, unite:'mm',
    plage_min:0, plage_max:10, statut_operationnel:'disponible',
    etalonnage:[{ id:'CAL-008-25',date_effet:'2025-12-01T00:00:00Z',echeance:'2026-12-01T00:00:00Z',decision:'accepte' }] },
  { id:'br', code:'BR-005', type:'Bague étalon', fabricant:null, resolution:null, unite:'mm',
    plage_min:null, plage_max:null, statut_operationnel:'maintenance', etalonnage:[] },
]
const study = { id:'MSA-014-03', instrument_id:'mic', revision_caracteristique_id:revision,
  methode:'anova', decision:'accepte', restrictions:null, pourcentage_rr:result.components.gage.studyVariationPct,
  ndc:result.ndc, echeance:'2027-01-15T00:00:00Z' }
const demo = {
  revision, raw:result, ndc:result.ndc, study:result.components.gage.studyVariationPct, tolerance:result.components.gage.tolerancePct,
  components: [
    { name:'EV', value:result.components.repeatability.contributionPct },
    { name:'AV', value:result.components.operator.contributionPct },
    { name:'O×P', value:result.components.interaction.contributionPct },
    { name:'PV', value:result.components.part.contributionPct },
  ],
}

export function Preview() {
  const [instruments, setInstruments] = useState(units)
  async function create(input: NewInstrument) {
    const code = input.code.toUpperCase()
    if (instruments.some(item => item.code === code) || (input.min === null) !== (input.max === null)
      || (input.min !== null && input.max !== null && (input.min >= input.max || !input.unit))
      || (input.resolution !== null && input.resolution <= 0)) throw new Error('Invalid instrument')
    setInstruments(items => [...items, { id: crypto.randomUUID(), code, type:input.type, fabricant:input.maker || null,
      unite:input.unit || null, plage_min:input.min, plage_max:input.max, resolution:input.resolution,
      statut_operationnel:'inconnu', etalonnage:[] }])
  }
  async function qualify(input: GateInput) {
    const item = instruments.find(value => value.id === input.instrument)
    const time = Date.parse(input.date)
    const applicable = input.revision === revision && input.method === 'contact' && input.domain === 'diamètre-alésage'
    const cal = item && latestCalibration(item, time)
    const evidence = applicable && item?.id === study.instrument_id && time >= Date.parse('2026-05-01')
    let status:'refuse'|'expire'|'accepte'|'preuve_insuffisante' = 'preuve_insuffisante'
    let reason = 'preuve_manquante'
    if (item?.statut_operationnel === 'maintenance') { status = 'refuse'; reason = 'instrument_indisponible' }
    else if (cal && (Date.parse(cal.echeance) <= time || (evidence && Date.parse(study.echeance) <= time))) { status = 'expire'; reason = 'date_echeance_atteinte' }
    else if (evidence && cal) { status = 'accepte'; reason = 'preuves_valides' }
    return { status, reason, evaluatedAt:input.date, calibration:cal?.id ?? null, study:evidence ? study.id : null,
      restrictions:null, automatic:status === 'accepte' }
  }
  return <MetrologyCenter instruments={instruments} studies={[study]} site="Atelier fictif"
    project="Alésage de carter" now={now} demo={demo} qualify={qualify} create={create} />
}

createRoot(document.getElementById('root')!).render(<Preview />)
