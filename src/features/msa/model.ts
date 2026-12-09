import { z } from 'zod'

export const instrumentSchema = z.object({
  id: z.string(), code: z.string(), type: z.string(), fabricant: z.string().nullable(),
  resolution: z.number().nullable(), unite: z.string().nullable(),
  plage_min: z.number().nullable(), plage_max: z.number().nullable(),
  statut_operationnel: z.enum(['inconnu','disponible','maintenance','hors_service']),
  etalonnage: z.array(z.object({ id: z.string(), date_effet: z.string(), echeance: z.string(), decision: z.string() })),
})
export const studySchema = z.object({
  id: z.string(), instrument_id: z.string(), revision_caracteristique_id: z.string(),
  methode: z.string(), decision: z.string(), restrictions: z.string().nullable(),
  pourcentage_rr: z.number().nullable(), ndc: z.number().nullable(), echeance: z.string().nullable(),
})
export const gateSchema = z.object({
  status: z.enum(['accepte','conditionnel','refuse','expire','preuve_insuffisante','non_applicable']),
  reason: z.string(), evaluatedAt: z.string(), calibration: z.string().nullable(),
  study: z.string().nullable(), restrictions: z.string().nullable(), automatic: z.boolean(),
})
export type Instrument = z.infer<typeof instrumentSchema>
export type Study = z.infer<typeof studySchema>
export type Gate = z.infer<typeof gateSchema>
export type GateInput = { instrument: string; revision: string; method: string; domain: string; date: string }
export type NewInstrument = { code: string; type: string; maker: string; unit: string; resolution: number | null; min: number | null; max: number | null }

export function latestCalibration(instrument: Instrument, now = Date.now()) {
  return instrument.etalonnage.filter(item => Date.parse(item.date_effet) <= now)
    .sort((a, b) => Date.parse(b.date_effet) - Date.parse(a.date_effet)
      || Number(b.decision === 'refuse') - Number(a.decision === 'refuse')
      || Date.parse(a.echeance) - Date.parse(b.echeance) || a.id.localeCompare(b.id))[0]
}

export function simulate(repeatability: number, reproducibility: number, part: number, tolerance: number) {
  const gage = Math.hypot(repeatability, reproducibility)
  const total = Math.hypot(gage, part)
  return {
    gage, study: total > 0 ? 100 * gage / total : null,
    tolerance: tolerance > 0 ? 600 * gage / tolerance : null,
    ndc: gage > 0 ? Math.max(1, Math.floor(1.41 * part / gage)) : null,
  }
}
