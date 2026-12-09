import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { supabase } from '@/lib/supabase'
import { can, type AccessContext } from '@/services/permissions/access'
import { z } from 'zod'
import { MetrologyCenter, type CalibrationUpload } from './metrology-center'
import { DigitalThread } from './digital-thread'
import { StudyEditor, type StudyOperations, type StudySelection } from './study-editor'
import { gateSchema, instrumentSchema, studySchema, type GateInput, type Instrument, type NewInstrument } from './model'

export function MsaWorkspace({ context }: { context: AccessContext }) {
  const { i18n, t } = useTranslation()
  const [data, setData] = useState<{ instruments: Instrument[]; studies: StudySelection[]; characteristics: {id:string;designation:string;numero:number}[] }>()
  const [error, setError] = useState(false)
  const [revision, setRevision] = useState(0)
  const site = context.site_id
  const project = context.projet_id
  const en = i18n.language?.startsWith('en')

  useEffect(() => {
    let active = true
    const client = supabase
    async function load() {
      if (!client) throw new Error('Supabase unavailable')
      const [instruments, studies, characteristics] = await Promise.all([
        client.rpc('msa_registre', { p_site:site, p_projet:project }),
        project ? client.from('etude_msa').select('id,instrument_id,revision_caracteristique_id,version_id,methode,decision,restrictions,pourcentage_rr,ndc,echeance,revision_msa,analyse_msa,version_document(statut)')
          .eq('site_id', site).eq('projet_id', project).order('date_effet', { ascending: false }).limit(200)
          : Promise.resolve({ data: [], error: null }),
        project ? client.from('revision_caracteristique').select('id,designation,numero')
          .eq('projet_id',project).order('designation').limit(200) : Promise.resolve({data:[]}),
      ])
      if (instruments.error || studies.error) throw new Error('MSA read failed')
      if (active) {
        setData({ instruments: instrumentSchema.array().parse(instruments.data), studies: studySchema.passthrough().array().parse(studies.data) as StudySelection[], characteristics: characteristics.data ?? [] })
        setError(false)
      }
    }
    void load().catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [site, project, revision])

  async function qualify(input: GateInput) {
    if (!supabase || !project) throw new Error('Project required')
    const result = await supabase.rpc('msa_qualification', { p_instrument: input.instrument, p_projet: project,
      p_revision: input.revision, p_methode: input.method, p_domaine: input.domain, p_date: input.date })
    if (result.error) throw result.error
    return gateSchema.parse(result.data)
  }

  async function create(input: NewInstrument) {
    if (!supabase) throw new Error('Supabase unavailable')
    const { error } = await supabase.rpc('msa_creer_instrument', { p_site:site, p_code:input.code,
      p_type:input.type, p_fabricant:input.maker, p_unite:input.unit, p_resolution:input.resolution, p_min:input.min, p_max:input.max })
    if (error) throw error
    setRevision(value => value + 1)
  }

  async function updateStatus(id:string, status:Instrument['statut_operationnel'], reason:string) {
    if (!supabase) throw new Error('Session required')
    const {error}=await supabase.rpc('msa_statut_instrument',{p_instrument:id,p_statut:status,p_motif:reason})
    if (error) throw error
    setRevision(value=>value+1)
  }
  async function uploadCalibration(input: CalibrationUpload) {
    if (!supabase) throw new Error('Session required')
    const from = new Date(input.from)
    const until = new Date(input.until)
    if (!(until.getTime() > from.getTime()) || input.file.size > 10485760 ||
      !(await input.file.slice(0,5).text()).startsWith('%PDF-')) throw new Error('Invalid certificate')
    const reserved = await supabase.rpc('msa_reserver_certificat', { p_site:site, p_instrument:input.instrument })
    if (reserved.error) throw reserved.error
    const reservation = z.object({ id:z.uuid(), path:z.string() }).parse(reserved.data)
    const upload = await supabase.storage.from('coreflow-documents-prives').upload(reservation.path,input.file, {
      contentType:'application/pdf',upsert:false,
    })
    if (upload.error) throw upload.error
    const saved = await supabase.rpc('msa_enregistrer_etalonnage', {
      p_id:reservation.id,p_effet:from.toISOString(),p_echeance:until.toISOString(),p_decision:input.decision,
    })
    if (saved.error) throw saved.error
    setRevision(value => value+1)
  }

  async function certificate(id: string) {
    const token = (await supabase?.auth.getSession())?.data.session?.access_token
    const base = import.meta.env.VITE_SUPABASE_URL?.trim()
    if (!token || !base) throw new Error('Session required')
    const response = await fetch(new URL('/functions/v1/telecharger-document', base), {
      method:'POST', headers:{ Authorization: `Bearer ${token}`, 'Content-Type':'application/json',
        apikey:import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ categorie:'certificat', id:id }),
    })
    if (!response.ok) throw new Error('Certificate unavailable')
    const url = URL.createObjectURL(await response.blob())
    const link = document.createElement('a')
    link.href = url
    link.download = `certificat-${id}`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const operations: StudyOperations = {
    async create(draft) {
      if (!supabase || !project) throw new Error('Project required')
      const result = await supabase.rpc('msa_creer_etude', { p_projet:project, p_instrument:draft.instrument, p_revision:draft.characteristic,
        p_titre:draft.title, p_methode:draft.method, p_mesure:draft.measurement, p_domaine:draft.domain, p_tolerance:draft.tolerance })
      if (result.error || !result.data) throw result.error ?? new Error('Study unavailable')
      setRevision(value => value + 1)
      return result.data
    },
    async save(id, rev, measurement) {
      if (!supabase) throw new Error('Session required')
      const result = await supabase.rpc('msa_sauver_mesure', { p_etude:id, p_revision:rev, p_piece:measurement.part,
        p_operateur:measurement.operator, p_essai:measurement.trial, p_valeur:measurement.value,
        p_resultat:measurement.result, p_reference:measurement.reference, p_motif:measurement.reason })
      if (result.error || typeof result.data !== 'number') throw result.error ?? new Error('Measurement unavailable')
      setRevision(value => value + 1)
      return result.data
    },
    async import(id, rev, measurements) {
      if (!supabase) throw new Error('Session required')
      const result = await supabase.rpc('msa_importer_mesures', { p_etude:id,p_revision:rev,p_mesures:measurements })
      if (result.error || typeof result.data !== 'number') throw result.error ?? new Error('Import failed')
      setRevision(value => value + 1)
      return result.data
    },
    async analyze(id) {
      if (!supabase) throw new Error('Session required')
      const result = await supabase.functions.invoke('analyser-msa', { body:{ id } })
      if (result.error) throw result.error
      setRevision(value => value + 1)
      return result.data
    },
    async transition(id, rev, action, fields) {
      if (!supabase) throw new Error('Session required')
      const result = await supabase.rpc('msa_workflow',{ p_etude:id,p_revision:rev,p_action:action,
        p_decision:fields?.decision,p_restrictions:fields?.restrictions,p_echeance:fields?.expiration ?? undefined,p_critere:fields?.criteria })
      if (result.error) throw result.error
      setRevision(value => value + 1)
    },
  }
  if (error) return <p role="alert">{en ? 'Metrology data is unavailable.' : 'Les données de métrologie sont indisponibles.'}</p>
  if (!data) return <p role="status">{t('loading')}</p>
  return <MetrologyCenter {...data} site={context.site} project={context.projet ?? undefined}
    qualify={project ? qualify : undefined} certificate={certificate}
    thread={project ? equipment => <DigitalThread key={equipment.id} project={project} instrument={equipment.id}
      studies={data.studies.filter(study=>study.instrument_id===equipment.id)} /> : undefined}
    editor={project && <StudyEditor en={en} instruments={data.instruments} studies={data.studies} characteristics={data.characteristics} operations={operations}
      writable={can(context, 'msa', 'U')} reviewer={can(context, 'msa', 'V')} />}
    updateStatus={project === null && can(context, 'msa', 'U') ? updateStatus : undefined}
    uploadCalibration={project === null && can(context, 'msa', 'U') ? uploadCalibration : undefined}
    create={project === null && can(context, 'msa', 'C') ? create : undefined} />
}
