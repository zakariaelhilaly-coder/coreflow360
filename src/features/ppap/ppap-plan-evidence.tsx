import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { rpc } from './ppap-profile-service'

const projection = z.object({
  etat: z.enum(['plan_en_attente', 'mandat_absent', 'selection_absente', 'source_invisible', 'publication_absente',
    'type_incompatible', 'processus_incompatible', 'date_invalide', 'valide', 'fige']),
  modifiable: z.boolean().optional(),
  options: z.array(z.object({ id: z.guid(), libelle: z.string() })).default([]),
  document_id: z.guid().nullish(),
  version_id: z.guid().optional(),
  source_id: z.guid().optional(),
  production: z.iso.datetime({ offset: true }).nullish(),
  fuseau: z.string().nullish(),
  date_effet: z.iso.datetime({ offset: true }).optional(),
  enregistre: z.boolean().optional(),
})

type PlanEvidence = z.infer<typeof projection>

export function PpapPlanEvidence({ version, writable, onChanged }: { version: string; writable: boolean; onChanged: () => void }) {
  const { t } = useTranslation()
  const [plan, setPlan] = useState<PlanEvidence>()
  const [document, setDocument] = useState('')
  const [local, setLocal] = useState('')
  const [offset, setOffset] = useState('')
  const [checked, setChecked] = useState<PlanEvidence>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  useEffect(() => {
    let current = true
    void rpc('ppap_plan7_lire', { p_version: version }).then(result => {
      if (!current) return
      const data = projection.parse(result)
      setPlan(data)
      setDocument(data.document_id ?? '')
    }).catch(() => { if (current) setError(true) })
    return () => { current = false }
  }, [version])

  const timestamp = local + offset.trim()
  const inputReady = Boolean(document && local && /^(Z|[+-]\d{2}:\d{2})$/.test(offset.trim()))
  const displayed = checked ?? plan
  const displayedVersion = displayed?.version_id ?? displayed?.source_id

  async function update(save: boolean) {
    if (busy || !inputReady) return
    setBusy(true)
    setError(false)
    try {
      const args = { p_version: version, p_document: document, p_production: timestamp }
      if (save && checked?.etat === 'valide' && checked.version_id) {
        await rpc('ppap_plan7_associer', { ...args, p_attendue: checked.version_id })
        setPlan(projection.parse(await rpc('ppap_plan7_lire', { p_version: version })))
        setChecked(undefined)
        onChanged()
      } else {
        const data = projection.parse(await rpc('ppap_plan7_lire', args))
        if (!data.modifiable || !data.options.some(option => option.id === document)) {
          setPlan(data)
          setDocument('')
          setChecked(undefined)
        } else {
          setPlan(previous => previous && { ...previous, options: data.options })
          setChecked(data)
        }
      }
    } catch (cause) {
      if (typeof cause === 'object' && cause !== null && 'code' in cause &&
          (cause.code === '42501' || cause.code === 'PGRST301' || cause.code === 'PGRST303')) {
        setPlan(undefined)
        setDocument('')
      }
      setChecked(undefined)
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return <div className="ppap-evidence-editor">
    {error && <p role="alert">{t('ppapPlan7Error')}</p>}
    {!error && !displayed && <p role="status">{t('ppapLoading')}</p>}
    {displayed && <p role="status">{t(`ppapPlan7_${displayed.etat}`)} {displayed.enregistre && t('ppapPlan7Linked')}</p>}
    {displayedVersion && <p>{t('ppapPlan7Version')} <strong>{displayedVersion}</strong></p>}
    {displayed?.date_effet && <p>{t('ppapPlan7Effective')} <time>{displayed.date_effet}</time></p>}
    {plan?.production && <p>{t('ppapPlan7ProductionSaved')} <time>{plan.production}</time> ({plan.fuseau})</p>}
    {plan?.etat === 'fige' && plan.document_id && <p>{t('ppapPlan7Document')} {plan.document_id}</p>}
    {plan?.modifiable && writable && <fieldset disabled={busy} className="ppap-form-grid">
      <label>{t('ppapPlan7Document')}<select value={document} onChange={event => { setDocument(event.target.value); setChecked(undefined) }}>
        <option value="">—</option>{plan.options.map(option => <option key={option.id} value={option.id}>{option.libelle}</option>)}
      </select></label>
      <label>{t('ppapPlan7Production')}<input type="datetime-local" value={local} step={1}
        onChange={event => { setLocal(event.target.value); setChecked(undefined) }} /></label>
      <label>{t('ppapPlan7Offset')}<input value={offset} placeholder="+01:00"
        onChange={event => { setOffset(event.target.value); setChecked(undefined) }} /></label>
      <Button type="button" variant="outline" disabled={!inputReady} onClick={() => void update(false)}>{t('ppapPlan7Check')}</Button>
      <Button type="button" disabled={!inputReady || checked?.etat !== 'valide'} onClick={() => void update(true)}>{t('ppapPlan7Attach')}</Button>
    </fieldset>}
  </div>
}
