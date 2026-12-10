import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DraftFields, SubmissionPanel, SubmissionValues, type DraftField } from './ppap-submission-fields'
import { displayPpapStatus } from './ppap-catalog'
import { SubmissionPrint } from './ppap-psw'
import { loadPpapFai, savePpapFai, type FaiDraft, type FaiRecord, type FaiRow } from './ppap-fai-service'
import type { PpapDossier, PpapVersion } from './ppap-types'

const identityFields: readonly DraftField[] = [
  { label: 'ppapDesignRevision' },
  { label: 'ppapFaiReport' },
  { label: 'ppapFaiEdition' },
]

const accountabilityFields: readonly DraftField[] = [
  { label: 'ppapSupplier' },
  { label: 'ppapManufacturingSite' },
  { label: 'ppapFaiResponsibility' },
  { label: 'ppapFaiAssembly', kind: 'long' },
  { label: 'ppapFaiScope', kind: 'long' },
]

const resultFields: readonly DraftField[] = [
  { label: 'ppapFaiMeasured' },
  { label: 'ppapFaiUnit' },
  { label: 'ppapFaiInstrument' },
  { label: 'ppapFaiDeviation', kind: 'long' },
  { label: 'ppapFaiProofReference', kind: 'long' },
]

const rowFields = {
  2: [{ label: 'ppapFaiItem' }, { label: 'ppapFaiSpecification' }, ...resultFields],
  3: [{ label: 'ppapFaiCharacteristic' }, { label: 'ppapFaiSpecification' }, { label: 'ppapFaiTolerance' }, ...resultFields],
}
const categories = ['ppapFaiMaterial', 'ppapFaiSpecialProcess', 'ppapFaiFunctionalTest']

type FaiForm = 1 | 2 | 3
const faiForms = [1, 2, 3] as const
const emptyFai: FaiDraft = { form1: {}, form2: [], form3: [] }
const linkFields = [
  ['preuve', 'ppapFaiProofVersion'], ['caracteristique', 'ppapFaiCharacteristicId'],
  ['revision_caracteristique', 'ppapFaiCharacteristicRevision'],
] as const

export function FaiWorkspace({ dossier, version, editable, active, previewOnly }: {
  dossier: PpapDossier
  version?: PpapVersion
  editable: boolean
  active: boolean
  previewOnly: boolean
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState<FaiForm>(1)
  const [draft, setDraft] = useState<FaiDraft>(() => previewOnly ? {
    ...emptyFai, form2: [{ id: crypto.randomUUID(), values: {} }], form3: [{ id: crypto.randomUUID(), values: {} }],
  } : emptyFai)
  const [saved, setSaved] = useState<FaiRecord>()
  const [error, setError] = useState('')
  const [savedNotice, setSavedNotice] = useState(false)
  const [reload, setReload] = useState(0)
  const [busy, setBusy] = useState(false)
  const [print, setPrint] = useState(false)
  const pending = useRef<{ key: string; id: string } | null>(null)
  const writing = useRef(false)
  const versionId = version?.id

  useEffect(() => {
    if (previewOnly || !versionId || !active) return
    let live = true
    void loadPpapFai(versionId).then(record => {
      if (live) {
        setSaved(record)
        setDraft(record.donnees ?? emptyFai)
        setError('')
      }
    }).catch(() => { if (live) setError('ppapFaiLoadError') })
    return () => { live = false }
  }, [versionId, version?.statut, previewOnly, active, reload])

  const writable = !busy && (previewOnly ? editable : Boolean(saved?.editable))
  const edit = writable ? (field: string, value: string) => setDraft(previous => ({
    ...previous, form1: { ...previous.form1, [field]: value },
  })) : undefined
  const identity = saved?.identification
  const identification = [
    ['ppapPartReference', identity?.piece ?? dossier.product?.reference],
    ['ppapPartName', identity?.designation ?? dossier.product?.designation],
    ['ppapCustomer', identity?.client ?? dossier.project?.client],
    ['ppapReference', identity?.reference ?? dossier.document?.libelle],
    ['ppapPswSelectedVersion', versionId && `v${version?.numero} · ${versionId}`],
    ['ppapFaiDossierStatus', saved?.statut && displayPpapStatus(saved.statut, t)],
  ] as const
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved?.donnees ?? emptyFai)

  async function save() {
    if (!saved || !versionId || writing.current) return
    const key = JSON.stringify([versionId, saved.revision, draft])
    const id = pending.current?.key === key ? pending.current.id : crypto.randomUUID()
    pending.current = { key, id }
    writing.current = true
    setBusy(true)
    setError('')
    setSavedNotice(false)
    try {
      const result = await savePpapFai(versionId, saved.revision, id, draft)
      setSaved(result)
      setDraft(result.donnees ?? emptyFai)
      setSavedNotice(true)
      pending.current = null
    } catch (failure) {
      const problem = failure && typeof failure === 'object' ? failure as { code?: string; message?: string } : {}
      setError(problem.code === '40001' ? 'ppapFaiConflict' : problem.message === 'ppap_fai_immutable' ? 'ppapFaiFrozen'
        : problem.message === 'ppap_fai_proof' ? 'ppapFaiProofError' : problem.message === 'ppap_fai_characteristic' ? 'ppapFaiCharacteristicError'
          : problem.message === 'ppap_fai_invalid' || failure instanceof Error && failure.name === 'ZodError' ? 'ppapFaiInvalid' : 'ppapFaiSaveError')
    } finally {
      writing.current = false
      setBusy(false)
    }
  }

  if (!previewOnly && !active) return null
  if (!previewOnly && !versionId) return <p>{t('ppapSelectVersion')}</p>

  return <section hidden={!active} className="ppap-submission-view">
    <header className="ppap-submission-heading"><h2>{t('ppapFaiHeading')}</h2><p>{t('ppapFaiContract')}</p></header>
    <p className="ppap-notice">{t(previewOnly ? editable ? 'ppapDraftNotice' : 'ppapDraftReadOnly' : 'ppapFaiProvisional')}</p>
    {!previewOnly && !saved && !error && <p role="status">{t('ppapLoading')}</p>}
    {error && <div role="alert" className="ppap-notice">{t(error)} {['ppapFaiConflict','ppapFaiFrozen','ppapFaiLoadError'].includes(error) &&
      <Button type="button" variant="outline" onClick={() => { setSavedNotice(false); setReload(value => value + 1) }}>{t('ppapRetry')}</Button>}</div>}
    {!previewOnly && saved && !saved.editable && <p>{t('ppapFaiFrozen')}</p>}
    <SubmissionPanel title={t('ppapIdentification')}>
      <SubmissionValues entries={previewOnly ? identification.slice(0,3) : identification} />
      <div className="ppap-form-grid ppap-submission-fields"><DraftFields fields={identityFields} values={draft.form1} onChange={edit} /></div>
    </SubmissionPanel>
    <nav className="ppap-detail-tabs" aria-label={t('ppapFaiForms')}>{faiForms.map(number =>
      <button type="button" key={number} aria-current={number === form ? 'page' : undefined}
        className={number === form ? 'is-active' : ''} onClick={() => setForm(number)}>{t('ppapFaiFormNumber', { number })}</button>,
    )}</nav>
    <div hidden={form !== 1}>
      <SubmissionPanel title={t('ppapFaiForm1')}>
        <div className="ppap-form-grid"><DraftFields fields={accountabilityFields} values={draft.form1} onChange={edit} /></div>
      </SubmissionPanel>
    </div>
    <FaiRows form={2} visible={form === 2} editable={writable} rows={draft.form2} linked={!previewOnly}
      change={update => setDraft(previous => ({ ...previous, form2: update(previous.form2) }))} />
    <FaiRows form={3} visible={form === 3} editable={writable} rows={draft.form3} linked={!previewOnly}
      change={update => setDraft(previous => ({ ...previous, form3: update(previous.form3) }))} />
    {!previewOnly && saved?.editable && <Button type="button" disabled={busy || !dirty} onClick={() => void save()}>{t('ppapFaiSave')}</Button>}
    {savedNotice && !dirty && <p role="status">{t('ppapFaiSaved')}</p>}
    {saved?.donnees && <SubmissionPrint active={active} showPreview={print} onToggle={() => setPrint(value => !value)} printLabel="ppapPswPrintUnsigned">
      <header><h2>{t('ppapFaiHeading')}</h2><p className="ppap-psw-draft-mark">{t('ppapFaiProvisional')}</p></header>
      <SubmissionValues entries={[...identification, ['ppapFaiContentRevision', String(saved.revision)]]} />
      <h3>{t('ppapFaiForm1')}</h3>
      <SubmissionValues entries={[...identityFields,...accountabilityFields].map(field => [field.label,saved.donnees?.form1[field.label]])} />
      {([2,3] as const).map(number => <section key={number}>
        <h3>{t(number === 2 ? 'ppapFaiForm2' : 'ppapFaiForm3')}</h3>
        {(number === 2 ? saved.donnees!.form2 : saved.donnees!.form3).map((row,index) => <div key={row.id}>
          <h4>{t('ppapFaiRow', { number: index + 1 })}</h4>
          <SubmissionValues entries={[
            ...(number === 2 ? [['ppapFaiCategory',row.values.category && t(row.values.category)] as const] : []),
            ...rowFields[number].map(field => [field.label,row.values[field.label]] as const),
            ...linkFields.filter(([key]) => row[key]).map(([key,label]) => [label,row[key]] as const),
          ]} />
        </div>)}
      </section>)}
    </SubmissionPrint>}
  </section>
}

function FaiRows({ form, visible, editable, rows, linked, change }: {
  form: 2 | 3; visible: boolean; editable: boolean; rows: FaiRow[]; linked: boolean
  change: (update: (rows: FaiRow[]) => FaiRow[]) => void
}) {
  const { t } = useTranslation()

  function updateRow(id: string, field: string, value: string) {
    change(previous => previous.map(row => row.id === id ? { ...row, values: { ...row.values, [field]: value } } : row))
  }

  function addRow() {
    const id = crypto.randomUUID()
    change(previous => [...previous, { id, values: {} }])
  }

  return <div hidden={!visible}>
    <SubmissionPanel title={t(form === 2 ? 'ppapFaiForm2' : 'ppapFaiForm3')}>
      <p className="ppap-muted">{t('ppapFaiSources')}</p>
      {rows.length === 0 && <p>{t('ppapFaiEmpty')}</p>}
      <div className="ppap-fai-rows">{rows.map((row, index) => {
        const legend = t('ppapFaiRow', { number: index + 1 })
        return <fieldset key={row.id} className="ppap-fai-row">
          <legend>{legend}</legend>
          <div className="ppap-form-grid">
            {form === 2 && <label>{t('ppapFaiCategory')}
              <select value={row.values.category ?? ''} disabled={!editable} onChange={event => updateRow(row.id, 'category', event.target.value)}>
                <option value="">{t('ppapDraftNoValue')}</option>
                {categories.map(category => <option key={category} value={category}>{t(category)}</option>)}
              </select>
            </label>}
            <DraftFields fields={rowFields[form]} values={row.values}
              onChange={editable ? (field, value) => updateRow(row.id, field, value) : undefined} />
            {linked && linkFields.slice(0,form === 2 ? 1 : 3).map(([key,label]) => <label key={key}>{t(label)}
              <input value={row[key] ?? ''} maxLength={36} readOnly={!editable} onChange={event => {
                const value = event.target.value
                change(previous => previous.map(item => item.id === row.id ? { ...item, [key]: value || null } : item))
              }} />
            </label>)}
          </div>
          {editable && <Button type="button" variant="outline" className="ppap-fai-remove"
            aria-label={`${t('ppapFaiRemoveRow')} · ${legend}`}
            onClick={() => change(previous => previous.filter(item => item.id !== row.id))}>{t('ppapFaiRemoveRow')}</Button>}
        </fieldset>
      })}</div>
      {editable && <Button type="button" variant="outline" disabled={rows.length >= 250} onClick={addRow}><Plus size={16} />{t('ppapFaiAddRow')}</Button>}
    </SubmissionPanel>
  </div>
}
