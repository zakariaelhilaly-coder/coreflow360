import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { rpc } from './ppap-profile-service'

const digest = z.string().regex(/^[a-f0-9]{64}$/)
const pdf = z.object({ pdf: z.string(), sha256: digest, verifie_le: z.string().nullable() })
const clientDossier = z.object({
  version: z.guid(), pdf: z.string(), sha256: digest,
  decisions: z.array(z.object({
    id: z.guid(), decision: z.enum(['approved', 'interim_approval', 'rejected']),
    motif: z.string().nullable(), conditions: z.string().nullable(), actions: z.string().nullable(),
    echeance: z.string().nullable(), quantite: z.number().nullable(),
  })),
})
const maxPdfSize = 5 * 1024 * 1024

function downloadPsw(encoded: string) {
  const bytes = Uint8Array.from(atob(encoded), character => character.charCodeAt(0))
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'PSW.pdf'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function readPdf(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(reader.error)
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.readAsDataURL(file)
  })
}

export function SignedPsw({ version, canDeposit, canVerify }: {
  version: string; canDeposit: boolean; canVerify: boolean
}) {
  const { i18n, t } = useTranslation()
  const fr = i18n.language.startsWith('fr')
  const [proof, setProof] = useState<z.infer<typeof pdf> | null>()
  const [file, setFile] = useState<File>()
  const [attestation, setAttestation] = useState('')
  const [failure, setFailure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let live = true
    void rpc('ppap_psw_pdf_lire', { p_version: version })
      .then(result => { if (live) setProof(pdf.nullable().parse(result)) })
      .catch(() => { if (live) setFailure(true) })
    return () => { live = false }
  }, [version, reload])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setFailure(false)
    try {
      if (proof && canVerify) {
        await rpc('ppap_psw_pdf_verifier', {
          p_version: version, p_sha256: proof.sha256, p_attestation: attestation.trim(),
        })
      } else if (canDeposit && file && file.size <= maxPdfSize) {
        await rpc('ppap_psw_pdf_deposer', { p_version: version, p_pdf: await readPdf(file) })
      }
      setReload(value => value + 1)
    } catch {
      setFailure(true)
    } finally {
      setBusy(false)
    }
  }

  return <section className="ppap-submission-view">
    <h3>{fr ? 'PSW signé' : 'Signed PSW'}</h3>
    {failure && <p role="alert">{t('ppapPswActionFailed')}</p>}
    {proof && <div>
      <p>SHA-256 <code>{proof.sha256}</code></p>
      <p>{proof.verifie_le ? (fr ? 'Vérifié' : 'Verified') : (fr ? 'Vérification requise' : 'Verification required')}</p>
      <Button type="button" variant="outline" onClick={() => downloadPsw(proof.pdf)}>{t('ppapPswDownload')}</Button>
    </div>}
    {proof === null && canDeposit && <form onSubmit={submit}>
      <label>{fr ? 'PDF signé (5 Mio maximum)' : 'Signed PDF (maximum 5 MiB)'}
        <input type="file" accept="application/pdf,.pdf" required disabled={busy} onChange={event => setFile(event.target.files?.[0])} />
      </label>
      <Button type="submit" disabled={busy || !file || file.size > maxPdfSize}>{fr ? 'Déposer le PDF' : 'Upload PDF'}</Button>
    </form>}
    {proof && !proof.verifie_le && canVerify && <form onSubmit={submit}>
      <label>{fr ? 'Attestation de contrôle de la signature et de la version' : 'Signature and version verification statement'}
        <textarea value={attestation} onChange={event => setAttestation(event.target.value)} maxLength={1000} required />
      </label>
      <Button type="submit" disabled={busy || !attestation.trim()}>{fr ? 'Attester la vérification' : 'Record verification'}</Button>
    </form>}
  </section>
}

export function ClientPpap({ share }: { share: string }) {
  const { i18n, t } = useTranslation()
  const fr = i18n.language.startsWith('fr')
  const [dossier, setDossier] = useState<z.infer<typeof clientDossier>>()
  const [outcome, setOutcome] = useState('approved')
  const [failure, setFailure] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  const labels = {
    approved: fr ? 'Approuvé' : 'Approved',
    interim_approval: fr ? 'Approbation intérimaire' : 'Interim approval',
    rejected: fr ? 'Rejeté' : 'Rejected',
  }

  useEffect(() => {
    let live = true
    void rpc('ppap_client_dossier', { p_partage: share })
      .then(result => { if (live) setDossier(clientDossier.parse(result)) })
      .catch(() => { if (live) { setDossier(undefined); setFailure(true) } })
    return () => { live = false }
  }, [share, reload])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const inputs = new FormData(event.currentTarget)
    const field = (key: string) => String(inputs.get(key) ?? '').trim() || null
    const due = field('due')
    const quantity = field('quantity')
    setBusy(true)
    setFailure(false)
    try {
      await rpc('ppap_client_decider', {
        p_partage: share, p_decision: outcome, p_motif: field('reason'),
        p_conditions: field('conditions'), p_actions: field('actions'),
        p_echeance: due ? new Date(due).toISOString() : null,
        p_quantite: quantity ? Number(quantity) : null,
      })
      setReload(value => value + 1)
    } catch {
      setFailure(true)
    } finally {
      setBusy(false)
    }
  }

  const interim = outcome === 'interim_approval'
  const priorInterim = dossier?.decisions.some(item => item.decision === 'interim_approval')
  const final = dossier?.decisions.some(item => item.decision !== 'interim_approval')
  return <section className="ppap-shell">
    <h1>{t('ppapClientDecision')}</h1>
    {failure && <p role="alert">{fr ? 'Accès ou décision refusés.' : 'Access or decision denied.'}</p>}
    {!dossier && !failure && <p role="status">{t('ppapLoading')}</p>}
    {dossier && <>
      <p>SHA-256 <code>{dossier.sha256}</code></p>
      <Button type="button" variant="outline" onClick={() => downloadPsw(dossier.pdf)}>{t('ppapPswDownload')}</Button>
      <ul>{dossier.decisions.map(entry => <li key={entry.id}>
        <strong>{labels[entry.decision]}</strong>
        {[entry.motif, entry.conditions, entry.actions, entry.echeance, entry.quantite].filter(Boolean).map((value, index) =>
          <p key={index}>{value}</p>)}
      </li>)}</ul>
      {!final && <form className="ppap-form-grid" onSubmit={submit}>
        <label>{t('ppapClientDecision')}<select value={outcome} onChange={event => setOutcome(event.target.value)}>
          {Object.entries(labels).filter(([value]) => value !== 'interim_approval' || !priorInterim).map(([value, label]) =>
            <option key={value} value={value}>{label}</option>)}
        </select></label>
        <label>{t('ppapReason')}<textarea name="reason" maxLength={2000} required={outcome === 'rejected'} /></label>
        {interim && <>
          <label>Conditions<textarea name="conditions" maxLength={2000} required /></label>
          <label>Actions<textarea name="actions" maxLength={2000} required /></label>
          <label>{fr ? 'Échéance (ou quantité limite)' : 'Deadline (or quantity limit)'}<input name="due" type="datetime-local" /></label>
          <label>{fr ? 'Quantité limite' : 'Quantity limit'}<input name="quantity" type="number" min="1" step="1" /></label>
        </>}
        <Button type="submit" disabled={busy}>{t('ppapDeliveryRecordDecision')}</Button>
      </form>}
    </>}
  </section>
}

const option = z.object({ id: z.guid(), label: z.string() })
const mandates = z.array(option.extend({
  client: z.string(), chef_actuel: z.guid().nullable(), chefs: z.array(option), processus: z.array(option),
  profils: z.array(option), partages: z.array(option.extend({ actif: z.boolean() })),
}))
type MandateDossier = z.infer<typeof mandates>[number]

export function PpapMandates({ site }: { site: string }) {
  const { i18n, t } = useTranslation()
  const fr = i18n.language.startsWith('fr')
  const [catalog, setCatalog] = useState<MandateDossier[]>([])
  const [selected, setSelected] = useState('')
  const [failed, setFailed] = useState(false)
  const [reload, setReload] = useState(0)
  const dossier = catalog.find(item => item.id === selected)
  useEffect(() => {
    let live = true
    void rpc('ppap_mandats_catalogue', { p_site: site })
      .then(result => { if (live) setCatalog(mandates.parse(result)) })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [site, reload])

  return <section className="ppap-shell">
    <h2>{fr ? 'Mandats PPAP' : 'PPAP mandates'}</h2>
    {failed && <p role="alert">{t('ppapLoadError')}</p>}
    <label>{fr ? 'Dossier' : 'Dossier'}
      <select value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="">{fr ? 'Sélectionner un dossier' : 'Select a dossier'}</option>
        {catalog.map(item => <option key={item.id} value={item.id}>{item.label} · {item.client}</option>)}
      </select>
    </label>
    {dossier && <MandateForms key={dossier.id + ':' + reload} dossier={dossier} onChanged={() => setReload(value => value + 1)} />}
  </section>
}

function MandateForms({ dossier, onChanged }: { dossier: MandateDossier; onChanged: () => void }) {
  const { i18n, t } = useTranslation()
  const fr = i18n.language.startsWith('fr')
  const [type, setType] = useState('production')
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  async function run(action: () => Promise<unknown>) {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      await action()
      onChanged()
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return <>
    {failed && <p role="alert">{t('ppapLoadError')}</p>}
    <form onSubmit={event => {
      event.preventDefault()
      const submitter = (event.nativeEvent as SubmitEvent).submitter
      const revoke = submitter?.getAttribute('value') === 'revoke'
      const data = new FormData(event.currentTarget)
      const field = (name: string) => String(data.get(name) ?? '').trim() || null
      if ((!revoke && (!field('chef') || !field('process'))) || !field('reason')) {
        setFailed(true)
        return
      }
      void run(() => rpc('ppap_habilitation_responsable_modifier', {
        p_dossier: dossier.id, p_chef: revoke ? null : field('chef'), p_processus: field('process'),
        p_profil: field('profile'), p_type_plan: type, p_exigence_client: field('requirement'), p_motif: field('reason') ?? '',
      }))
    }}>
      <fieldset disabled={busy} className="ppap-form-grid">
        <legend>{fr ? 'Habilitation du chef de projet' : 'Project lead authorization'}</legend>
        <label>{fr ? 'Chef de projet' : 'Project lead'}<select name="chef" defaultValue={dossier.chef_actuel ?? ''}>
          <option value="">—</option>{dossier.chefs.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        <label>{fr ? 'Processus' : 'Process'}<select name="process">
          <option value="">—</option>{dossier.processus.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select></label>
        <label>{fr ? 'Type de plan' : 'Plan type'}<select value={type} onChange={event => setType(event.target.value)}>
          <option value="production">Production</option><option value="prototype">Prototype</option>
          <option value="pre_lancement">{fr ? 'Pré-lancement' : 'Pre-launch'}</option><option value="safe_launch">Safe launch</option>
        </select></label>
        {type !== 'production' && <>
          <label>{fr ? 'Profil client' : 'Customer profile'}<select name="profile">
            <option value="">—</option>{dossier.profils.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select></label>
          <label>{fr ? 'Exigence client' : 'Customer requirement'}<input name="requirement" maxLength={1000} /></label>
        </>}
        <label>{t('ppapReason')}<textarea name="reason" maxLength={1000} required /></label>
        <Button type="submit">{fr ? 'Accorder' : 'Grant'}</Button>
        {dossier.chef_actuel && <Button type="submit" value="revoke" variant="outline">{fr ? 'Révoquer' : 'Revoke'}</Button>}
      </fieldset>
    </form>
    {dossier.partages.map(share => <form key={share.id} onSubmit={event => {
      event.preventDefault()
      const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim()
      void run(() => rpc('ppap_mandat_client_modifier', { p_partage: share.id, p_actif: !share.actif, p_motif: reason }))
    }}>
      <fieldset disabled={busy} className="ppap-form-grid">
        <legend>{fr ? 'Mandat du représentant client' : 'Customer representative mandate'} · {share.label}</legend>
        {share.actif && <a href={'/espace/ppap?ppap-share=' + share.id}>{fr ? 'Lien de la soumission' : 'Submission link'}</a>}
        <label>{t('ppapReason')}<textarea name="reason" maxLength={1000} required /></label>
        <Button type="submit">{share.actif ? (fr ? 'Révoquer le mandat' : 'Revoke mandate') : (fr ? 'Mandater le représentant' : 'Authorize representative')}</Button>
      </fieldset>
    </form>)}
  </>
}

const ownerOptions = z.object({ actuel: z.guid().nullable(), candidats: z.array(option) })

export function PpapOwner({ dossier }: { dossier: string }) {
  const { i18n, t } = useTranslation()
  const fr = i18n.language.startsWith('fr')
  const [data, setData] = useState<z.infer<typeof ownerOptions> | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  useEffect(() => {
    let live = true
    void rpc('ppap_responsable_candidats', { p_dossier: dossier })
      .then(value => { if (live) setData(ownerOptions.nullable().parse(value)) })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [dossier, reload])
  if (!data) return failed ? <p role="alert">{t('ppapLoadError')}</p> : null

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    const owner = String(form.get('owner') ?? '') || null
    const reason = String(form.get('reason') ?? '').trim()
    setBusy(true)
    setFailed(false)
    try {
      await rpc('ppap_responsable_modifier', { p_dossier: dossier, p_responsable: owner, p_motif: reason })
      setReload(value => value + 1)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }

  return <form key={reload} onSubmit={save}>
    <fieldset className="ppap-form-grid" disabled={busy}>
      <legend>{fr ? 'Responsable habilité du dossier' : 'Authorized dossier owner'}</legend>
      <label>{fr ? 'Responsable' : 'Owner'}<select name="owner" defaultValue={data.actuel ?? ''}>
        <option value="">{fr ? 'Aucun responsable' : 'No owner'}</option>
        {data.candidats.map(entry => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
      </select></label>
      <label>{t('ppapReason')}<textarea name="reason" maxLength={1000} required /></label>
      <Button type="submit">{fr ? 'Enregistrer la désignation' : 'Save designation'}</Button>
      {failed && <p role="alert">{t('ppapLoadError')}</p>}
    </fieldset>
  </form>
}
