import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ppapElements } from './ppap-catalog'
import {
  applyPpapProfile, loadPpapCompleteness, loadPpapProfiles, publishPpapProfile, requirementDecision, submitPpapForReview,
  type PpapCompleteness, type PpapProfile, type PpapProfileList, type RequirementDecision,
} from './ppap-profile-service'
import type { PpapProductRow, PpapProjectRow, PpapVersion } from './ppap-types'

const levels = [1, 2, 3, 4, 5]
const decisionLabels: Record<RequirementDecision, string> = {
  soumettre: 'ppapProfileSubmitProof',
  conserver: 'ppapProfileRetainProof',
  non_applicable: 'ppapNotApplicableShort',
}

function actionError(error: unknown) {
  if (error && typeof error === 'object') {
    if ('code' in error && error.code === '40001') return 'ppapProfileConflict'
    if ('message' in error && error.message === 'ppap_requirements_incomplete') return 'ppapProfileIncomplete'
  }
  return 'ppapProfileSaveError'
}

export function PpapProfileCatalog({ projects, products }: { projects: PpapProjectRow[]; products: PpapProductRow[] }) {
  const { t } = useTranslation()
  const [projectId, setProjectId] = useState('')
  const [level, setLevel] = useState(1)
  const project = projects.find(row => row.id === projectId)

  return <Card className="ppap-panel"><CardContent className="ppap-profile-content">
    <h2>{t('ppapProfiles')}</h2>
    <div className="ppap-form-grid">
      <label>{t('ppapProject')}<select value={projectId} onChange={event => setProjectId(event.target.value)}>
        <option value="">{t('ppapSelectProject')}</option>
        {projects.map(row => <option key={row.id} value={row.id}>
          {row.client} · {products.find(product => product.id === row.produit_id)?.reference ?? row.id.slice(0, 8)}
        </option>)}
      </select></label>
      <label>{t('ppapLevel')}<select value={level} onChange={event => setLevel(Number(event.target.value))}>
        {levels.map(value => <option key={value} value={value}>{t('ppapLevelLabel', { level: value })}</option>)}
      </select></label>
    </div>
    {project && <ProfileVersions key={project.id + ':' + level} project={project} level={level} />}
  </CardContent></Card>
}

function ProfileVersions({ project, level }: { project: PpapProjectRow; level: number }) {
  const { t } = useTranslation()
  const [data, setData] = useState<PpapProfileList>()
  const [selectedId, setSelectedId] = useState('')
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState(false)
  const [reload, setReload] = useState(0)
  useEffect(() => {
    let active = true
    void loadPpapProfiles(project.id, level).then(result => {
      if (active) setData(result)
    }).catch(() => {
      if (active) setError(true)
    })
    return () => { active = false }
  }, [project.id, level, reload])
  if (error) return <div role="alert" className="ppap-notice">{t('ppapProfileLoadError')} <Button type="button" onClick={() => {
    setError(false)
    setReload(value => value + 1)
  }}>{t('ppapRetry')}</Button></div>
  if (!data) return <p role="status">{t('ppapLoading')}</p>

  const latest = data.profils[0]
  const selected = data.profils.find(item => item.id === selectedId) ?? latest
  if (editing) return <ProfileForm project={project.id} level={level} latest={latest} onCancel={() => setEditing(false)}
    onPublish={profile => {
      setData({ ...data, profils: [profile, ...data.profils] })
      setSelectedId(profile.id)
      setEditing(false)
    }} />

  return <>
    {selected ? <>
      <label className="ppap-version-select">{t('ppapProfileVersion')}
        <select value={selected.id} onChange={event => setSelectedId(event.target.value)}>
          {data.profils.map(item => <option key={item.id} value={item.id}>{profileOption(item)}</option>)}
        </select>
      </label>
      <ProfileRequirements profile={selected} />
    </> : <p>{t('ppapNoCustomerProfile')}</p>}
    {data.peut_publier && <Button type="button" onClick={() => setEditing(true)}>{t('ppapProfileNewVersion')}</Button>}
  </>
}

type DraftRequirement = Omit<PpapProfile['exigences'][number], 'decision'> & { decision: RequirementDecision | '' }

function ProfileForm({ project, level, latest, onCancel, onPublish }: {
  project: string
  level: number
  latest?: PpapProfile
  onCancel: () => void
  onPublish: (profile: PpapProfile) => void
}) {
  const { t, i18n } = useTranslation()
  const [contract, setContract] = useState('')
  const [rows, setRows] = useState<DraftRequirement[]>(() => latest?.exigences ?? ppapElements.map(item => ({
    numero: item.number, decision: '', justification: null, attendu: null,
  })))
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const isFrench = i18n.language.startsWith('fr')

  function edit(number: number, change: Partial<DraftRequirement>) {
    setRows(current => current.map(row => row.numero === number ? { ...row, ...change } : row))
  }

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const requirements = rows.flatMap(row => row.decision ? [{ ...row, decision: row.decision }] : [])
    if (!contract.trim() || requirements.length !== ppapElements.length ||
      requirements.some(row => row.decision === 'non_applicable' && !row.justification?.trim())) {
      setError('ppapProfileInvalid')
      return
    }
    setBusy(true)
    setError('')
    try {
      onPublish(await publishPpapProfile({ project, level, contract, requirements, base: latest?.id }))
    } catch (failure) {
      setError(actionError(failure))
    } finally {
      setBusy(false)
    }
  }

  return <form onSubmit={publish} className="ppap-profile-content">
    <p>{t('ppapProfilePublishNotice')}</p>
    <fieldset disabled={busy} className="ppap-form-grid ppap-profile-fields">
      <label>{t('ppapProfileContract')}<input required maxLength={160} value={contract} onChange={event => setContract(event.target.value)} /></label>
      {ppapElements.map(item => {
        const row = rows.find(entry => entry.numero === item.number)!
        return <fieldset key={item.number} className="ppap-form-grid ppap-profile-category">
          <legend>{item.number}. {isFrench ? item.fr : item.en}</legend>
          <label>{t('ppapApplicability')}<select required value={row.decision} onChange={event => {
            const decision = requirementDecision.safeParse(event.target.value)
            edit(item.number, { decision: decision.success ? decision.data : '' })
          }}>
            <option value="">{t('ppapProfileChooseDecision')}</option>
            {requirementDecision.options.map(decision => <option key={decision} value={decision}>{t(decisionLabels[decision])}</option>)}
          </select></label>
          {row.decision === 'non_applicable' ? <label>{t('ppapReason')}<input required maxLength={4000} value={row.justification ?? ''}
            onChange={event => edit(item.number, { justification: event.target.value })} /></label>
            : <label>{t('ppapProfileExpected')}<input maxLength={1000} value={row.attendu ?? ''}
              onChange={event => edit(item.number, { attendu: event.target.value })} /></label>}
        </fieldset>
      })}
    </fieldset>
    {error && <p role="alert" className="ppap-notice">{t(error)}</p>}
    <div className="ppap-form-actions">
      <Button type="button" variant="outline" disabled={busy} onClick={onCancel}>{t('ppapCancel')}</Button>
      <Button type="submit" disabled={busy}>{t('ppapProfilePublish')}</Button>
    </div>
  </form>
}

function profileOption(profile: PpapProfile) {
  return `v${profile.version} · ${profile.contrat}`
}

function ProfileRequirements({ profile, result }: { profile: PpapProfile; result?: PpapCompleteness }) {
  const { t, i18n } = useTranslation()
  const isFrench = i18n.language.startsWith('fr')
  return <div className="ppap-profile-content">
    <p><strong>{profileOption(profile)}</strong> · {profile.client}</p>
    {result && <p role="status">{t('ppapProfileCompleteness', { satisfied: result.satisfaits, total: result.attendus })}{' · '}
      {t(result.complet ? 'ppapProfileComplete' : 'ppapProfileIncomplete')}</p>}
    <ol className="ppap-profile-list">{ppapElements.map(item => {
      const row = profile.exigences.find(requirement => requirement.numero === item.number)!
      const missing = result && !result.elements.find(requirement => requirement.numero === item.number)?.satisfaite
      return <li key={item.number} className="ppap-requirement-state-row">
        <strong>{isFrench ? item.fr : item.en}</strong>
        <span>{t(decisionLabels[row.decision])}{missing && <span className="ppap-field-error"> · {t('ppapProfileMissing')}</span>}</span>
        {row.decision === 'non_applicable' && row.justification && <span>{t('ppapReason')} · {row.justification}</span>}
        {row.attendu && <span>{t('ppapProfileExpected')} · {row.attendu}</span>}
      </li>
    })}</ol>
  </div>
}

export function PpapProfileAssignment({ project, level, version, writable, onChanged }: {
  project: string
  level: number
  version: PpapVersion
  writable: boolean
  onChanged: () => void
}) {
  const { t } = useTranslation()
  const [result, setResult] = useState<PpapCompleteness | null>()
  const [profiles, setProfiles] = useState<PpapProfile[]>([])
  const [profileId, setProfileId] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const draft = version.statut === 'brouillon'
  useEffect(() => {
    let active = true
    void loadPpapCompleteness(version.id).then(async completion => {
      if (!active) return
      setResult(completion)
      if (!completion && draft && writable) {
        const list = await loadPpapProfiles(project, level)
        if (active) setProfiles(list.peut_publier ? list.profils : [])
      }
    }).catch(() => {
      if (active) setError('ppapProfileLoadError')
    })
    return () => { active = false }
  }, [version.id, project, level, draft, writable, reload])

  async function change(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
      setReload(value => value + 1)
      onChanged()
    } catch (failure) {
      setError(actionError(failure))
      setReload(value => value + 1)
    } finally {
      setBusy(false)
    }
  }

  return <Card className="ppap-panel"><CardContent className="ppap-profile-content">
    <h2>{t('ppapCustomerRequirements')}</h2>
    {result === undefined && !error && <p role="status">{t('ppapLoading')}</p>}
    {result === null && <p>{t('ppapNoCustomerProfile')}</p>}
    {result === null && profiles.length > 0 && draft && writable && <>
      <p>{t('ppapProfileLockNotice')}</p>
      <label className="ppap-version-select">{t('ppapProfileVersion')}<select value={profileId} disabled={busy} onChange={event => setProfileId(event.target.value)}>
        <option value="">{t('ppapProfileChoose')}</option>
        {profiles.map(profile => <option key={profile.id} value={profile.id}>{profileOption(profile)}</option>)}
      </select></label>
      <Button type="button" disabled={busy || !profileId} onClick={() => void change(() => applyPpapProfile(version.id, profileId))}>
        {t('ppapProfileApply')}
      </Button>
    </>}
    {result && <ProfileRequirements profile={result.profil} result={result} />}
    {result && draft && writable && <Button type="button" disabled={busy || !result.complet}
      onClick={() => void change(() => submitPpapForReview(version.id))}>{t('ppapProfileRequestReview')}</Button>}
    {error && <div role="alert" className="ppap-notice">{t(error)} {error === 'ppapProfileLoadError' &&
      <Button type="button" variant="outline" onClick={() => { setError(''); setReload(value => value + 1) }}>
        {t('ppapRetry')}
      </Button>}</div>}
  </CardContent></Card>
}
