import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { calculateStudy, type Calculation, type Observation } from '../../../packages/msa-engine'
import { displayError, field, timestamp, type RunMsaAction } from './msa-forms'
import { calculateOnServer, changeStudy, method, reviseStudy, type MsaData, type Study } from './msa-service'
import { Results } from './msa-results'

type Measurement = Omit<Observation, 'value' | 'trial'> & { key: number; value: string; trial: string }

export function MsaStudy({ study, data, write, validate, create, run, openStudy }: {
  study: Study; data: MsaData; write: boolean; validate: boolean; create: boolean; run: RunMsaAction; openStudy: (study: string) => void
}) {
  const { t, i18n } = useTranslation()
  const [rows, setRows] = useState<Measurement[]>(() => study.measurements.map((row, key) => ({
    ...row, key, value: String(row.value), trial: String(row.trial),
  })))
  const nextKey = useRef(rows.length)
  const [dirty, setDirty] = useState(false)
  const [reason, setReason] = useState('')
  const [profile, setProfile] = useState(study.profile ?? '')
  const [preview, setPreview] = useState<Calculation>()
  const [previewError, setPreviewError] = useState<string>()
  const operators = Object.fromEntries(data.operators.map(operator => [operator.id, operator.nom]))
  const instrument = data.instruments.find(item => item.id === study.instrument_id)
  const revision = data.revisions.find(item => item.id === study.revision_caracteristique_id)
  const isAttribute = study.methode === 'kappa'
  const editable = write && study.status === 'brouillon' && method.safeParse(study.methode).success
  const refused = study.decisions.some(item => item.decision === 'refuse')
  const verified = study.decisions.some(item => item.etape === 'verification' && item.decision === 'accepte')
  const date = (value: string) => new Intl.DateTimeFormat(i18n.resolvedLanguage, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

  function update(next: Measurement[]) {
    setRows(next)
    setDirty(true)
    setPreview(undefined)
    setPreviewError(undefined)
  }

  function edit(key: number, column: 'part' | 'operator' | 'trial' | 'value' | 'reference', value: string) {
    update(rows.map(row => row.key === key ? { ...row, [column]: value } : row))
  }

  function observations() {
    return rows.map((row): Observation => {
      const value = row.value.trim()
      if (!value || !row.part.trim() || !row.operator || !/^(?:[1-9]|10)$/.test(row.trial)
          || (!isAttribute && !Number.isFinite(Number(value)))) throw new Error('invalid')
      return { part: row.part.trim(), operator: row.operator, trial: Number(row.trial),
        value: isAttribute ? value : Number(value),
        ...(isAttribute && row.reference?.trim() ? { reference: row.reference.trim() } : {}) }
    })
  }

  function previewResult() {
    try {
      const tolerance = !isAttribute && revision?.unite && revision.unite === instrument?.unite
        && revision.usl !== null && revision.lsl !== null ? revision.usl - revision.lsl : undefined
      setPreview(calculateStudy({ method: method.parse(study.methode), observations: observations(), tolerance }))
      setPreviewError(undefined)
    } catch (error) {
      setPreview(undefined)
      setPreviewError(displayError(error, t))
    }
  }

  return <article className="msa-card msa-detail">
    <h2>{study.title}</h2>
    <dl className="msa-facts">
      <div><dt>{t('msaInstrument')}</dt><dd>{instrument?.code ?? study.instrument_id}</dd></div>
      <div><dt>{t('msaCharacteristic')}</dt><dd>{revision ? `${revision.designation} · r${revision.numero}` : study.revision_caracteristique_id}</dd></div>
      <div><dt>{t('msaMethod')}</dt><dd>{t(`msa_${study.methode}`, { defaultValue: study.methode })}</dd></div>
      <div><dt>{t('msaVersion')}</dt><dd>v{study.number} · {t(`msa_${study.status}`)}</dd></div>
      <div><dt>{t('msaEffect')}</dt><dd>{date(study.date_effet)}</dd></div>
      <div><dt>{t('msaExpiry')}</dt><dd>{study.echeance ? date(study.echeance) : '—'}</dd></div>
      <div><dt>{t('msaInterpretation')}</dt><dd>{t(`msa_${study.interpretation ?? 'non_evalue'}`)}</dd></div>
      <div><dt>{t('msaDecision')}</dt><dd>{t(`msa_${study.decision}`)}</dd></div>
      {study.restrictions && <div><dt>{t('msaRestrictions')}</dt><dd>{study.restrictions}</dd></div>}
      {study.profile && <div><dt>{t('msaProfile')}</dt><dd>{data.profiles.find(item => item.id === study.profile)?.reference ?? study.profile}</dd></div>}
    </dl>
    <details open={editable || undefined}>
      <summary>{t('msaMeasures')} ({rows.length})</summary>
      <div className="msa-measures">
        {rows.map((row, index) => <fieldset key={row.key}>
          <legend>{t('msaMeasures')} {index + 1}</legend>
          <div className="msa-form">
            <label>{t('msaPart')}{editable ? <input value={row.part} maxLength={128} onChange={event => edit(row.key, 'part', event.target.value)} /> : <span>{row.part}</span>}</label>
            <label>{t('msaOperator')}{editable ? <select value={row.operator} onChange={event => edit(row.key, 'operator', event.target.value)}>
              <option value="">{t('msaSelect')}</option>
              {row.operator && !operators[row.operator] && <option value={row.operator}>{row.operator}</option>}
              {data.operators.map(operator => <option key={operator.id} value={operator.id}>{operator.nom}</option>)}
            </select> : <span>{operators[row.operator] ?? row.operator}</span>}</label>
            <label>{t('msaTrial')}{editable ? <input type="number" min={1} max={10} value={row.trial} onChange={event => edit(row.key, 'trial', event.target.value)} /> : <span>{row.trial}</span>}</label>
            <label>{t('msaValue')}{editable ? <input type={isAttribute ? 'text' : 'number'} step="any" maxLength={128}
              value={row.value} onChange={event => edit(row.key, 'value', event.target.value)} /> : <span>{row.value}</span>}</label>
            {isAttribute && <label>{t('msaReference')}{editable ? <input value={row.reference ?? ''} maxLength={128}
              onChange={event => edit(row.key, 'reference', event.target.value)} /> : <span>{row.reference ?? '—'}</span>}</label>}
            {editable && <Button type="button" variant="outline" onClick={() => update(rows.filter(item => item.key !== row.key))}>{t('msaRemove')}</Button>}
          </div>
        </fieldset>)}
      </div>
      {editable && <>
        <div className="msa-actions">
          <Button variant="outline" onClick={() => update([...rows, { key: nextKey.current++, part: '', operator: '', trial: '1', value: '' }])}>{t('msaAddRow')}</Button>
          <Button variant="outline" onClick={previewResult}>{t('msaPreview')}</Button>
        </div>
        {dirty && study.measurements.length > 0 && <label className="msa-field">{t('msaReason')}<input value={reason} onChange={event => setReason(event.target.value)} /></label>}
        <div className="msa-actions">
          <Button disabled={!dirty || (study.measurements.length > 0 && !reason.trim())}
            onClick={() => run(() => changeStudy(study, 'save', { observations: observations(), reason }))}>{t('msaSaveMeasures')}</Button>
        </div>
      </>}
    </details>
    {editable && <div className="msa-actions">
      <label className="msa-field">{t('msaProfile')}<select value={profile} onChange={event => setProfile(event.target.value)}>
        <option value="">{t('msaNoProfile')}</option>
        {data.profiles.filter(item => item.method === study.methode).map(item =>
          <option value={item.id} key={item.id}>{item.reference} · v{item.revision}</option>)}
      </select></label>
      <Button disabled={dirty || !study.measurements.length} onClick={() => run(() => calculateOnServer(study.id, profile || null))}>{t('msaCalculate')}</Button>
    </div>}
    {previewError && <p role="alert">{previewError}</p>}
    {preview && <Results calculation={preview} heading={t('msaPreviewLabel')} operators={operators} />}
    {study.calculation && <Results calculation={study.calculation} heading={t('msaStored')} operators={operators} />}
    <section className="msa-workflow">
      <h3>{t('msaValidation')}</h3>
      {study.decisions.length > 0 && <ul className="msa-history">{study.decisions.map((item, index) => (
        <li key={`${item.etape}:${index}`}>{t(`msa_${item.etape}`)} · {t(`msa_${item.decision}`)} · {date(item.date_decision)}</li>
      ))}</ul>}
      {editable && <Button disabled={dirty || !study.calculation} onClick={() => run(() => changeStudy(study, 'submit'))}>{t('msaSubmit')}</Button>}
      {validate && study.etag !== null && study.status === 'verification' && !refused && <>
        <p>{t('msaSignatureHint')}</p>
        <Button onClick={() => run(() => changeStudy(study, verified ? 'approve' : 'verify'))}>{t(verified ? 'msaApprove' : 'msaVerify')}</Button>
      </>}
      {validate && study.etag !== null && study.status === 'approuve' &&
        <Button onClick={() => run(() => changeStudy(study, 'publish'))}>{t('msaPublish')}</Button>}
      {create && (refused || ['approuve', 'publie'].includes(study.status)) && method.safeParse(study.methode).success &&
        <details><summary>{t('msaRevise')}</summary><form className="msa-form" onSubmit={event => {
          event.preventDefault()
          const form = new FormData(event.currentTarget)
          run(async () => openStudy(await reviseStudy(study.id, timestamp(field(form, 'effect')),
            field(form, 'expiry') ? timestamp(field(form, 'expiry')) : null, field(form, 'reason'))))
        }}>
          <label>{t('msaEffect')}<input name="effect" type="datetime-local" required /></label>
          <label>{t('msaExpiry')}<input name="expiry" type="datetime-local" /></label>
          <label>{t('msaReason')}<input name="reason" required /></label>
          <Button type="submit">{t('msaRevise')}</Button>
        </form></details>}
    </section>
  </article>
}
