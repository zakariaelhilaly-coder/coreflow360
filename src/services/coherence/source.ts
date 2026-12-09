import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import { evaluateSignalRouting } from '@/services/notifications/quality-routing'
import { can, contextKey, loadAccess, type AccessContext } from '@/services/permissions/access'
import { evaluationSchema, modules, snapshotSchema, type Check, type QualityModule, type Snapshot, type ThreadNode } from './contracts'

import type { Database } from '@/types/database.types'

const rowSchema = z.record(z.string(), z.union([z.string(), z.boolean(), z.number(), z.null()]))
type Row = z.infer<typeof rowSchema>
type Query = { table: keyof Database['public']['Tables']; columns: string; module?: QualityModule; right?: string; scope?: string }
const queries: Query[] = [
  { table: 'caracteristique', columns: 'id,reference' },
  { table: 'revision_caracteristique', columns: 'id,caracteristique_id,numero,designation,statut,categorie' },
  { table: 'phase', module: 'apqp', columns: 'id,numero,libelle,statut' },
  { table: 'livrable', module: 'apqp', columns: 'id,phase_id,libelle,statut,echeance,responsable_id' },
  { table: 'jalon', module: 'apqp', columns: 'id,phase_id,libelle,decision,statut,echeance,responsable_id' },
  { table: 'risque', module: 'amdec', columns: 'id,version_id,ap' },
  { table: 'risque_caracteristique', module: 'amdec', columns: 'risque_id,revision_caracteristique_id' },
  { table: 'controle_amdec', module: 'amdec', columns: 'id,risque_id,type,description' },
  { table: 'action_amdec', module: 'amdec', columns: 'id,risque_id,etat,echeance,responsable_id,description,responsable_libelle' },
  { table: 'operation', right: 'processus', columns: 'id,libelle,processus_id' },
  { table: 'processus', right: 'processus', columns: 'id,libelle' },
  { table: 'flux_operation', right: 'processus', columns: 'id,operation_source_id,operation_cible_id,type_flux' },
  { table: 'poste', right: 'plan', scope: 'site_id', columns: 'id,code' },
  { table: 'plan_surveillance', module: 'plan', columns: 'id,document_id,type' },
  { table: 'ligne_controle', module: 'plan', columns: 'id,version_id,revision_caracteristique_id,operation_id,poste_id,instrument_id,methode' },
  { table: 'source_controle', module: 'plan', columns: 'controle_amdec_id,ligne_id' },
  { table: 'instrument', module: 'msa', scope: 'site_id', columns: 'id,code,statut_operationnel,etalonnage_applicable,msa_applicable' },
  { table: 'etude_msa', module: 'msa', columns: 'id,version_id,instrument_id,revision_caracteristique_id,methode,date_effet,echeance,decision' },
  { table: 'suivi_spc', module: 'spc', columns: 'id,caracteristique_id,operation_id,poste_id' },
  { table: 'configuration_spc', module: 'spc', columns: 'id,suivi_id,revision_caracteristique_id,type_carte,version_plan_id,date_effet,statut,domaine_msa' },
  { table: 'sous_groupe', module: 'spc', columns: 'id,configuration_id,ligne_id,date_mesure' },
  { table: 'alerte', module: 'spc', columns: 'id,groupe_id,regle,date_confirmation,etat' },
  { table: 'regle_routage_alerte', right: 'routage', scope: 'site_id', columns: 'id,poste_id,type_alerte,niveau' },
  { table: 'document', columns: 'id,libelle,type' },
  { table: 'version_document', columns: 'id,document_id,numero,statut' },
  { table: 'dossier_ppap', module: 'ppap', columns: 'id,document_id,niveau,statut' },
  { table: 'element_ppap', module: 'ppap', columns: 'id,version_id,numero,applicabilite,statut' },
  { table: 'preuve_ppap', module: 'ppap', columns: 'element_id,version_document_id' },
]
const get = (row: Row, key: string) => row[key] == null ? null : String(row[key])
const keyOf = (kind: string, id: string | null) => id ? kind + ':' + id : ''
const status = z.object({ status: z.enum(['accepte','non_applicable','expire','conditionnel','refuse','preuve_insuffisante']),
  reason: z.string(), calibration: z.guid().nullable(), study: z.guid().nullable(),
  calibrationExpiresAt: z.iso.datetime({ offset: true }).nullable() })

export async function loadQualitySnapshot(context: AccessContext, signal: AbortSignal): Promise<Snapshot> {
  const db = supabase
  if (!db || !context.projet_id) throw new Error('project-required')
  const scope = { company: context.entreprise_id, site: context.site_id, project: context.projet_id }
  const { data: project, error } = await db.from('projet').select('id,client,statut')
    .eq('id', scope.project).eq('site_id', scope.site).eq('entreprise_id', scope.company).abortSignal(signal).maybeSingle()
  if (error || !project) throw new Error('scope-unavailable')

  const availability = Object.fromEntries(modules.map(module => [module, can(context, module, 'R')
    ? 'available' : 'denied'])) as Snapshot['availability']
  const rows = new Map<string, Row[]>()
  const outcomes = await Promise.all(queries.map(async query => {
    const right = query.right ?? query.module
    if (right && !can(context, right, 'R')) return { query, items: [], broken: false }
    const result = await db.from(query.table).select(query.columns)
      .eq(query.scope ?? 'projet_id', query.scope ? scope.site : scope.project).limit(501).abortSignal(signal)
    const parsed = z.array(rowSchema).safeParse(result.data)
    return { query, items: parsed.success ? parsed.data.slice(0, 500) : [],
      broken: Boolean(result.error || !parsed.success || parsed.data.length > 500) }
  }))
  for (const { query, items, broken } of outcomes) {
    rows.set(query.table, items)
    if (broken && query.module && availability[query.module] === 'available') availability[query.module] = 'insufficient'
  }

  const list = (table: string) => rows.get(table) ?? []
  const nodes = new Map<string, ThreadNode>()
  const edges: Snapshot['edges'] = []
  const checks: Check[] = []
  const primary: QualityModule = can(context, 'apqp', 'R') ? 'apqp' : can(context, 'plan', 'R') ? 'plan' : 'spc'
  const evaluatedAt = new Date().toISOString()
  const add = (kind: string, module: QualityModule, row: Row, label: string | null, version?: string | null,
    state?: string | null, date?: string | null) => {
    const key = get(row, 'id')
    if (!key || availability[module] === 'denied' || availability[module] === 'unavailable') return ''
    const id = keyOf(kind, key)
    nodes.set(id, { id, key, module, kind, label: label || key, version: version ?? null,
      status: state ?? null, date: date ?? null, due: get(row, 'echeance'),
      owner: get(row, 'responsable_libelle') ?? get(row, 'responsable_id') ?? undefined })
    return id
  }
  const link = (from: string, to: string, relation: string) => {
    if (nodes.has(from) && nodes.has(to) && !edges.some(edge => edge.from === from && edge.to === to && edge.relation === relation)) {
      edges.push({ from, to, relation })
    }
  }
  const check = (code: Check['code'], object: string, state: Check['state'], proof: string[] = []) => {
    if (!nodes.has(object)) return
    checks.push({ code, object, state, proof: proof.filter(id => nodes.has(id)) })
  }
  const make = (table: string, kind: string, module: QualityModule, label: string, version?: string,
    state?: string, date?: string) => list(table).forEach(row => add(kind, module, row, get(row, label),
    version === 'numero' ? get(row, version) : null, state ? get(row, state) : null, date ? get(row, date) : null))
  const relations = (table: string, kind: string, ...targets: [string, string, string][]) => {
    for (const row of list(table)) {
      for (const [field, to, relation] of targets) link(keyOf(kind, get(row, 'id')), keyOf(to, get(row, field)), relation)
    }
  }

  if (!list('plan_surveillance').length && availability.plan === 'available') availability.plan = 'unavailable'
  if (!list('dossier_ppap').length && availability.ppap === 'available') availability.ppap = 'unavailable'
  const projectId = add('project', primary, rowSchema.parse(project), context.projet ?? project.client, null, project.statut)
  make('caracteristique', 'characteristic', primary, 'reference')
  make('revision_caracteristique', 'revision', primary, 'designation', 'numero', 'statut')
  list('caracteristique').forEach(row => link(keyOf('characteristic', get(row, 'id')), projectId, 'project'))
  relations('revision_caracteristique', 'revision', ['caracteristique_id', 'characteristic', 'revision'])
  make('phase', 'phase', 'apqp', 'libelle', 'numero', 'statut')
  make('livrable', 'deliverable', 'apqp', 'libelle', undefined, 'statut')
  make('jalon', 'milestone', 'apqp', 'libelle', undefined, 'statut')
  relations('livrable', 'deliverable', ['phase_id', 'phase', 'phase'])
  relations('jalon', 'milestone', ['phase_id', 'phase', 'phase'])
  list('phase').forEach(row => link(keyOf('phase', get(row, 'id')), projectId, 'project'))
  make('risque', 'risk', 'amdec', 'ap', 'version_id', 'ap')
  make('controle_amdec', 'control', 'amdec', 'description', undefined, 'type')
  make('action_amdec', 'action', 'amdec', 'description', undefined, 'etat')
  for (const row of list('risque_caracteristique')) link(keyOf('risk', get(row, 'risque_id')),
    keyOf('revision', get(row, 'revision_caracteristique_id')), 'risk')
  relations('controle_amdec', 'control', ['risque_id', 'risk', 'control'])
  relations('action_amdec', 'action', ['risque_id', 'risk', 'action'])
  make('operation', 'operation', primary, 'libelle')
  make('processus', 'flow', primary, 'libelle')
  make('poste', 'station', 'plan', 'code')
  relations('operation', 'operation', ['processus_id', 'flow', 'operation'])
  for (const row of list('flux_operation')) link(keyOf('operation', get(row, 'operation_source_id')),
    keyOf('operation', get(row, 'operation_cible_id')), get(row, 'type_flux') ?? 'flow')
  make('plan_surveillance', 'plan', 'plan', 'type')
  make('ligne_controle', 'line', 'plan', 'methode', 'version_id')
  relations('ligne_controle', 'line', ['revision_caracteristique_id', 'revision', 'revision'], ['operation_id', 'operation', 'operation'],
    ['poste_id', 'station', 'station'], ['instrument_id', 'instrument', 'instrument'])
  make('instrument', 'instrument', 'msa', 'code', undefined, 'statut_operationnel')
  // FK relationships are emitted only when both objects passed the server read policies.
  relations('ligne_controle', 'line', ['instrument_id', 'instrument', 'instrument'])
  for (const row of list('source_controle')) link(keyOf('control', get(row, 'controle_amdec_id')),
    keyOf('line', get(row, 'ligne_id')), 'source')
  make('etude_msa', 'study', 'msa', 'methode', 'version_id', 'decision', 'date_effet')
  relations('etude_msa', 'study', ['instrument_id', 'instrument', 'instrument'], ['revision_caracteristique_id', 'revision', 'revision'])
  make('configuration_spc', 'configuration', 'spc', 'type_carte', 'version_plan_id', 'statut', 'date_effet')
  make('sous_groupe', 'subgroup', 'spc', 'date_mesure', undefined, undefined, 'date_mesure')
  make('alerte', 'alert', 'spc', 'regle', undefined, 'etat', 'date_confirmation')
  relations('configuration_spc', 'configuration', ['revision_caracteristique_id', 'revision', 'revision'])
  relations('sous_groupe', 'subgroup', ['configuration_id', 'configuration', 'configuration'], ['ligne_id', 'line', 'recorded-line'])
  relations('alerte', 'alert', ['groupe_id', 'subgroup', 'alert'])
  for (const row of list('configuration_spc')) {
    const tracking = list('suivi_spc').find(item => item.id === row.suivi_id)
    if (!tracking) continue
    const from = keyOf('configuration', get(row, 'id'))
    link(from, keyOf('operation', get(tracking, 'operation_id')), 'operation')
    link(from, keyOf('station', get(tracking, 'poste_id')), 'station')
  }
  make('dossier_ppap', 'dossier', 'ppap', 'niveau', undefined, 'statut')
  make('element_ppap', 'element', 'ppap', 'numero', 'version_id', 'statut')
  const documents = new Map(list('document').map(row => [row.id, row]))
  for (const row of list('version_document')) {
    const doc = documents.get(row.document_id)
    const module = modules.find(item => item === doc?.type)
    if (!module || !doc) continue
    const id = add('document', module, row, get(doc, 'libelle'), get(row, 'numero'), get(row, 'statut'))
    for (const [table, kind] of [['risque', 'risk'], ['ligne_controle', 'line'], ['etude_msa', 'study'], ['element_ppap', 'element']]) {
      list(table).filter(item => item.version_id === row.id).forEach(item => {
        const entity = nodes.get(keyOf(kind, get(item, 'id')))
        if (entity && id) {
          entity.version = get(row, 'numero')
          link(entity.id, id, 'document-version')
        }
      })
    }
    for (const [table, kind] of [['plan_surveillance', 'plan'], ['dossier_ppap', 'dossier']]) {
      list(table).filter(item => item.document_id === doc.id).forEach(item => link(id, keyOf(kind, get(item, 'id')), 'document'))
    }
  }
  for (const row of list('preuve_ppap')) {
    link(keyOf('element', get(row, 'element_id')), keyOf('document', get(row, 'version_document_id')), 'proof')
  }
  relations('configuration_spc', 'configuration', ['version_plan_id', 'document', 'plan-version'])

  const scopedInstruments = new Set(list('ligne_controle').map(row => row.instrument_id).concat(list('etude_msa').map(row => row.instrument_id)))
  const visibleInstruments = list('instrument').filter(row => scopedInstruments.has(row.id))
  const instrumentIds = visibleInstruments.map(row => get(row, 'id')).filter(id => id !== null)
  // Remove the shared site catalogue from the project payload.
  for (const row of list('instrument')) if (!scopedInstruments.has(row.id)) nodes.delete(keyOf('instrument', get(row, 'id')))
  if (instrumentIds.length) {
    const reply = await db.from('etalonnage').select('id,instrument_id,date_effet,echeance,decision')
      .in('instrument_id', instrumentIds).limit(501).abortSignal(signal)
    const parsed = z.array(rowSchema).safeParse(reply.data)
    if (parsed.success && parsed.data.length <= 500) for (const row of parsed.data) {
      const instrument = keyOf('instrument', get(row, 'instrument_id'))
      const id = add('calibration', 'msa', row, nodes.get(instrument)?.label ?? null, null, get(row, 'decision'), get(row, 'date_effet'))
      link(id, instrument, 'calibration')
    }
  }
  const usedStations = new Set([...list('ligne_controle'), ...list('suivi_spc')].map(row => row.poste_id))
  for (const row of list('poste')) if (!usedStations.has(row.id)) nodes.delete(keyOf('station', get(row, 'id')))
  for (const row of visibleInstruments) {
    const target = keyOf('instrument', get(row, 'id'))
    check('INSTRUMENT_AVAILABLE', target, row.statut_operationnel === 'disponible' ? 'pass'
      : row.statut_operationnel === 'inconnu' ? 'insufficient' : 'fail')
  }
  for (const row of list('action_amdec')) {
    check('AMDEC_ACTION', keyOf('action', get(row, 'id')),
      ['cloturee', 'cloture', 'termine', 'terminee', 'completed', 'closed'].includes(String(row.etat)) ? 'pass' : 'fail')
  }
  for (const row of list('livrable')) {
    const id = keyOf('deliverable', get(row, 'id'))
    check('DELIVERABLE_COMPLETE', id, row.statut === 'termine' ? 'pass'
      : get(row, 'echeance') && get(row, 'echeance')! < evaluatedAt.slice(0, 10) ? 'fail' : 'insufficient')
  }
  for (const row of list('jalon')) check('MILESTONE_READY', keyOf('milestone', get(row, 'id')),
    row.decision === 'stop' ? 'fail' : row.decision === 'go' && row.statut === 'approuve' ? 'pass' : 'insufficient')
  for (const row of list('alerte')) {
    const id = keyOf('alert', get(row, 'id'))
    check('ALERT_REACTION', id, ['ouverte', 'accusee'].includes(String(row.etat)) ? 'fail'
      : ['reaction_saisie', 'cloturee'].includes(String(row.etat)) ? 'pass' : 'insufficient')
  }
  const routing = outcomes.find(result => result.query.table === 'regle_routage_alerte')
  const routingConfig = {
    permitted: can(context, 'routage', 'R'),
    complete: routing?.broken === false,
    rules: list('regle_routage_alerte').map(item => ({
      type: get(item, 'type_alerte'), level: Number(item.niveau), station: get(item, 'poste_id'),
    })),
  }
  for (const row of list('alerte')) {
    const group = list('sous_groupe').find(item => item.id === row.groupe_id)
    const configuration = list('configuration_spc').find(item => item.id === group?.configuration_id)
    const tracking = list('suivi_spc').find(item => item.id === configuration?.suivi_id)
    check('ALERT_ROUTING', keyOf('alert', get(row, 'id')),
      evaluateSignalRouting(get(row, 'regle'), tracking ? get(tracking, 'poste_id') : null, routingConfig))
  }
  for (const row of list('revision_caracteristique')) {
    if (row.categorie !== 'CC' || row.statut !== 'publie') continue
    const proof = list('configuration_spc').filter(config => config.revision_caracteristique_id === row.id)
      .map(config => keyOf('configuration', get(config, 'id')))
    check('CAPABILITY_REQUIRED', keyOf('revision', get(row, 'id')), 'insufficient', proof)
  }
  for (const row of list('source_controle')) {
    const line = list('ligne_controle').find(entry => entry.id === row.ligne_id)
    const control = list('controle_amdec').find(entry => entry.id === row.controle_amdec_id)
    const revisions = control && list('risque_caracteristique').filter(entry => entry.risque_id === control.risque_id)
    if (!line || !control || !revisions?.length) continue
    const id = keyOf('line', get(line, 'id'))
    if (nodes.has(id)) {
      const proof = [keyOf('control', get(control, 'id'))]
      check('PFMEA_PLAN', id, 'pass', proof)
      check('REVISION_MATCH', id, revisions.some(revision => revision.revision_caracteristique_id === line.revision_caracteristique_id)
        ? 'pass' : 'insufficient', proof)
    }
  }
  for (const row of list('element_ppap')) {
    const target = keyOf('element', get(row, 'id'))
    if (row.applicabilite === false) {
      check('PPAP_EVIDENCE', target, 'not-applicable')
      continue
    }
    const proof = list('preuve_ppap').filter(item => item.element_id === row.id)
      .map(item => keyOf('document', get(item, 'version_document_id'))).filter(id => nodes.has(id))
    if (!proof.length) {
      check('PPAP_EVIDENCE', target, 'insufficient')
      continue
    }
    const olderProof = list('version_document').some(version => proof.includes(keyOf('document', get(version, 'id')))
      && list('version_document').some(newer => newer.document_id === version.document_id
        && Number(newer.numero) > Number(version.numero) && ['approuve','publie'].includes(String(newer.statut))))
    check('PPAP_EVIDENCE', target, olderProof ? 'fail' : 'pass', proof)
  }
  if (availability.plan === 'available' && can(context, 'amdec', 'R')) {
    const planResponse = await db.rpc('plan_surveillance_lire', { p_projet: scope.project }).abortSignal(signal)
    const recorded = z.object({ plans: z.array(z.object({ versions: z.array(z.object({
      id: z.guid(), status: z.string(), legacy: z.boolean(), pfmea: z.guid().nullable(),
      effective: z.iso.datetime({ offset: true }).nullable(),
      rows: z.array(z.object({ source: z.guid().nullish() })),
    })) })) }).safeParse(planResponse.data)
    if (recorded.success) {
      const current = recorded.data.plans.flatMap(plan => {
        const candidates = plan.versions.filter(version => version.status === 'publie' && version.effective
          && Date.parse(version.effective) <= Date.parse(evaluatedAt))
          .sort((a, b) => Date.parse(b.effective!) - Date.parse(a.effective!))
        const first = candidates[0]
        return first && !first.legacy && first.pfmea && first.effective !== candidates[1]?.effective
          && nodes.has(keyOf('document', first.id)) ? [first] : []
      }).slice(0, 15)
      await Promise.all(current.map(async version => {
        const reply = await db.rpc('plan_surveillance_lire', { p_projet: scope.project, p_pfmea: version.pfmea! }).abortSignal(signal)
        const expected = z.object({ sources: z.array(z.object({ source: z.guid(), issue: z.string().nullable() })) }).safeParse(reply.data)
        if (!expected.success) return
        const actual = new Set(version.rows.map(row => row.source))
        for (const source of expected.data.sources) {
          check('PFMEA_PLAN', keyOf('control', source.source), source.issue ? 'insufficient'
            : actual.has(source.source) ? 'pass' : 'fail', [keyOf('document', version.id)])
        }
      }))
    }
  }
  // Use the public qualification entry point only for a concrete recorded SPC/Plan tuple.
  const groupsByConfig = new Map<string, Row[]>()
  for (const row of list('sous_groupe')) {
    const id = get(row, 'configuration_id')!
    groupsByConfig.set(id, [...(groupsByConfig.get(id) ?? []), row])
  }
  const inputs = list('configuration_spc').flatMap(config => {
    const groups = groupsByConfig.get(get(config, 'id')!) ?? []
    const lineIds = new Set(groups.map(group => group.ligne_id))
    if (lineIds.size !== 1 || config.statut !== 'active') return []
    const line = list('ligne_controle').find(row => lineIds.has(row.id))
    const instrument = visibleInstruments.find(row => row.id === line?.instrument_id)
    return line ? [{ config, line, instrument }] : []
  })
  await Promise.all(inputs.slice(0, 30).map(async ({ config, line, instrument }) => {
    const configuration = get(config, 'id')
    const lineId = get(line, 'id')
    if (configuration && lineId) {
      const projected = await db.rpc('qualite_contexte_spc', {
        p_entreprise: scope.company, p_site: scope.site, p_projet: scope.project,
        p_configuration: configuration, p_ligne: lineId, p_date: evaluatedAt,
      }).abortSignal(signal)
      const verdict = z.object({ plan: evaluationSchema, domain: evaluationSchema, revision: evaluationSchema }).safeParse(projected.data)
      if (verdict.success) {
        const object = keyOf('configuration', configuration)
        const proof = [keyOf('line', lineId)]
        check('PLAN_APPLICABLE', object, verdict.data.plan, proof)
        check('MSA_DOMAIN', object, verdict.data.domain, proof)
        check('REVISION_MATCH', object, verdict.data.revision, proof)
      }
    }
    if (!instrument || line.revision_caracteristique_id !== config.revision_caracteristique_id) return
    const args = z.object({ p_instrument: z.guid(), p_revision: z.guid(), p_methode: z.string().min(1),
      p_domaine: z.string().min(1) }).safeParse({ p_instrument: instrument.id,
      p_revision: config.revision_caracteristique_id, p_methode: line.methode, p_domaine: config.domaine_msa })
    if (!args.success) return
    const reply = await db.rpc('msa_qualification', { ...args.data, p_projet: scope.project, p_date: evaluatedAt }).abortSignal(signal)
    const result = status.safeParse(reply.data)
    const target = keyOf('instrument', get(instrument, 'id'))
    if (!result.success) {
      if (reply.error?.code === '42501') check('MSA_QUALIFICATION', target, 'denied')
      return
    }
    const qualification = result.data
    const proof = [keyOf('study', qualification.study), keyOf('calibration', qualification.calibration)]
    const calibration = qualification.calibrationExpiresAt
    check('MSA_QUALIFICATION', target, qualification.status === 'accepte' ? 'pass'
      : qualification.status === 'non_applicable' ? 'not-applicable'
      : qualification.status === 'preuve_insuffisante' ? 'insufficient' : 'fail', proof)
    check('CALIBRATION_CURRENT', target, instrument.etalonnage_applicable === false && qualification.status === 'non_applicable'
      ? 'not-applicable' : calibration && Date.parse(calibration) <= Date.parse(evaluatedAt) ? 'fail'
      : calibration && qualification.status === 'accepte' ? 'pass' : 'insufficient', proof)
  }))
  const access = await loadAccess()
  const current = access.contexts.find(item => contextKey(item) === contextKey(context))
  if (signal.aborted || !current || context.droits.some(right => !current.droits.includes(right))) throw new Error('scope-changed')
  return snapshotSchema.parse({ scope, evaluatedAt, availability, nodes: [...nodes.values()], edges,
    checks: checks.sort((a, b) => a.code.localeCompare(b.code) || a.object.localeCompare(b.object)
      || a.state.localeCompare(b.state) || a.proof.join().localeCompare(b.proof.join())) })
}
