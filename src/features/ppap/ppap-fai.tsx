import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DraftFields, SubmissionPanel, SubmissionValues, type DraftField } from './ppap-submission-fields'
import type { PpapDossier } from './ppap-types'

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

type DraftRow = { id: number; values: Record<string, string> }
type FaiForm = 1 | 2 | 3
const faiForms = [1, 2, 3] as const

export function FaiWorkspace({ dossier, editable, active }: {
  dossier: PpapDossier
  editable: boolean
  active: boolean
}) {
  const { t } = useTranslation()
  const [form, setForm] = useState<FaiForm>(1)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const edit = editable ? (field: string, value: string) => setDraft(previous => ({ ...previous, [field]: value })) : undefined
  return <section hidden={!active} className="ppap-submission-view">
    <header className="ppap-submission-heading"><h2>{t('ppapFaiHeading')}</h2><p>{t('ppapFaiContract')}</p></header>
    <p className="ppap-notice">{t(editable ? 'ppapDraftNotice' : 'ppapDraftReadOnly')}</p>
    <SubmissionPanel title={t('ppapIdentification')}>
      <SubmissionValues entries={[
        ['ppapPartReference', dossier.product?.reference],
        ['ppapPartName', dossier.product?.designation],
        ['ppapCustomer', dossier.project?.client],
      ]} />
      <div className="ppap-form-grid ppap-submission-fields"><DraftFields fields={identityFields} values={draft} onChange={edit} /></div>
    </SubmissionPanel>
    <nav className="ppap-detail-tabs" aria-label={t('ppapFaiForms')}>{faiForms.map(number =>
      <button type="button" key={number} aria-current={number === form ? 'page' : undefined}
        className={number === form ? 'is-active' : ''} onClick={() => setForm(number)}>{t('ppapFaiFormNumber', { number })}</button>,
    )}</nav>
    <div hidden={form !== 1}>
      <SubmissionPanel title={t('ppapFaiForm1')}>
        <div className="ppap-form-grid"><DraftFields fields={accountabilityFields} values={draft} onChange={edit} /></div>
      </SubmissionPanel>
    </div>
    <FaiRows form={2} visible={form === 2} editable={editable} />
    <FaiRows form={3} visible={form === 3} editable={editable} />
  </section>
}

function FaiRows({ form, visible, editable }: { form: 2 | 3; visible: boolean; editable: boolean }) {
  const { t } = useTranslation()
  const nextId = useRef(2)
  const [rows, setRows] = useState<DraftRow[]>([{ id: 1, values: {} }])

  function updateRow(id: number, field: string, value: string) {
    setRows(previous => previous.map(row => row.id === id ? { ...row, values: { ...row.values, [field]: value } } : row))
  }

  function addRow() {
    const id = nextId.current++
    setRows(previous => [...previous, { id, values: {} }])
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
          </div>
          {editable && <Button type="button" variant="outline" className="ppap-fai-remove"
            aria-label={`${t('ppapFaiRemoveRow')} · ${legend}`}
            onClick={() => setRows(previous => previous.filter(item => item.id !== row.id))}>{t('ppapFaiRemoveRow')}</Button>}
        </fieldset>
      })}</div>
      {editable && <Button type="button" variant="outline" onClick={addRow}><Plus size={16} />{t('ppapFaiAddRow')}</Button>}
    </SubmissionPanel>
  </div>
}
