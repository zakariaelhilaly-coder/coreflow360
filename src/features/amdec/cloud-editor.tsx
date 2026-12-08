import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { supabase } from '@/lib/supabase'
import type { Json } from '@/types/database.types'
import { can, type AccessContext } from '@/services/permissions/access'
import { articlesSchema } from './article-contract'
import { Nonconformity } from './nonconformity'
import { cloudFiles } from './cloud-files'
import { AmdecEditor } from './editor'
import { contentSchema, emptyContent, gridSchema, riskSchema, type Library, type References, type StudyDetails } from './model'

const snapshotSchema = z.object({ perimetre: z.string().optional(), processus_id: z.guid().nullish(), amdec: contentSchema.optional() })
const decisionSchema = z.array(z.object({ utilisateur_id: z.guid(), etape: z.enum(['verification','approbation']), decision: z.string(), date_decision: z.string() }))
const versionsSchema = z.array(z.object({
  id: z.guid(), numero: z.number().int().positive(), statut: z.enum(['brouillon','verification','approuve','publie']),
  instantane: snapshotSchema.nullable(), amdec_revision: z.number().int().nonnegative(), amdec_auteur: z.guid().nullable(),
  approbation: decisionSchema,
}))
const studySchema = z.object({ id: z.guid(), type: z.enum(['DFMEA','PFMEA']),
  document: z.object({ libelle: z.string(), version_document: versionsSchema }) })

async function loadEditor(studyId: string, context: AccessContext, signal: AbortSignal) {
  if (!supabase || !context.projet_id) throw new Error('Missing context')
  const db = supabase
  const [studyResult, revisions, owners] = await Promise.all([
    db.from('etude_amdec').select('id,type,document!inner(libelle,version_document(id,numero,statut,instantane,amdec_revision,amdec_auteur,approbation(utilisateur_id,etape,decision,date_decision)))')
      .eq('id', studyId).eq('entreprise_id', context.entreprise_id).eq('projet_id', context.projet_id).abortSignal(signal).single(),
    db.from('revision_caracteristique').select('id,designation,categorie,numero')
      .eq('projet_id', context.projet_id).in('statut', ['approuve','publie']).order('numero').abortSignal(signal),
    db.rpc('amdec_responsables', { p_projet: context.projet_id }).abortSignal(signal),
  ])
  if (studyResult.error || revisions.error || owners.error) throw new Error('Could not load data')
  const stored = studySchema.parse(studyResult.data)
  const rows = stored.document.version_document.sort((a, b) => a.numero - b.numero)
  if (!rows.length) throw new Error('No visible versions')
  const archives: Record<string, Record<string, unknown[]>> = {}
  await Promise.all(rows.filter(row => !row.instantane?.amdec).map(async row => {
    const result = await db.rpc('amdec_lire_normalise', { p_version: row.id }).abortSignal(signal)
    if (result.error) throw result.error
    const archive = z.record(z.string(), z.array(z.unknown())).parse(result.data)
    if (Object.values(archive).some(items => items.length)) archives[row.id] = archive
  }))
  const process = rows.at(-1)?.instantane?.processus_id
  const references: References = {
    operations: [], edges: [],
    characteristics: (revisions.data ?? []).map(row => ({
      id: row.id, label: [row.categorie, row.designation, 'v' + row.numero].filter(Boolean).join(' · '),
    })),
  }
  if (process) {
    const [operations, edges] = await Promise.all([
      db.from('operation').select('id,libelle,type_symbole').eq('processus_id', process).eq('projet_id', context.projet_id)
        .order('ordre').abortSignal(signal),
      db.from('flux_operation').select('id,operation_source_id,operation_cible_id,condition')
        .eq('processus_id', process).eq('projet_id', context.projet_id).abortSignal(signal),
    ])
    if (operations.error || edges.error) throw new Error('Could not load process')
    references.operations = (operations.data ?? []).map(row => ({ id: row.id, label: row.libelle, kind: row.type_symbole }))
    references.edges = (edges.data ?? []).map(row => ({
      id: row.id, source: row.operation_source_id, target: row.operation_cible_id, label: row.condition ?? undefined,
    }))
  }
  const study: StudyDetails = { id: stored.id, type: stored.type, title: stored.document.libelle, versions: rows.map(row => ({
    id: row.id, number: row.numero, status: row.statut, content: row.instantane?.amdec ?? emptyContent(row.instantane?.perimetre),
    author: row.amdec_auteur ?? '',
    verifier: row.approbation.find(decision => decision.etape === 'verification' && decision.decision === 'accepte')?.utilisateur_id,
    approver: row.approbation.find(decision => decision.etape === 'approbation' && decision.decision === 'accepte')?.utilisateur_id,
    history: [...row.approbation].sort((a,b)=>a.date_decision.localeCompare(b.date_decision)).map(decision=>({
      action:decision.etape==='verification'?'verify' as const:'approve' as const,
      actor:(owners.data??[]).find(user=>user.id===decision.utilisateur_id)?.nom??decision.utilisateur_id,
      date:decision.date_decision,decision:decision.decision,
    })),
  })) }
  const catalogue = await db.rpc('amdec_catalogue_lire', { p_projet: context.projet_id, p_type: study.type }).abortSignal(signal)
  if (catalogue.error) throw catalogue.error
  const record = z.object({ id: z.guid(), reference: z.string(), contenu: z.unknown() })
  const parsedCatalogue = z.object({
    entries: z.array(record.extend({ revision: z.number() })),
    templates: z.array(record.extend({ version: z.number() })),
    grids: z.array(z.object({ id: z.guid(), version: z.number(), contenu: z.record(z.string(),z.unknown()) })),
  }).parse(catalogue.data)
  const grids = parsedCatalogue.grids.flatMap(row => {
    const parsed = gridSchema.safeParse({ ...row.contenu, id: row.id, version: row.version })
    return parsed.success ? [parsed.data] : []
  })
  const library: Library[] = []
  for (const row of parsedCatalogue.entries) {
    if (!row.contenu || typeof row.contenu !== 'object' || Array.isArray(row.contenu)) continue
    const parsed = riskSchema.safeParse({ ...row.contenu, fn: row.id })
    if (parsed.success) library.push({ id: row.id, title: row.reference, revision: row.revision, kind: 'risk', content: parsed.data })
  }
  for (const row of parsedCatalogue.templates) {
    const parsed = contentSchema.safeParse(row.contenu)
    if (parsed.success) library.push({ id: row.id, title: row.reference, revision: row.version, kind: 'template', content: parsed.data })
  }
  const findings = await db.from('non_conformite').select('id,description,risque!inner(version_id)')
    .eq('projet_id',context.projet_id).in('risque.version_id',rows.map(row => row.id)).limit(100).abortSignal(signal)
  if (findings.error) throw findings.error
  const articles = await db.rpc('amdec_entrees', { p_projet: context.projet_id, p_type: study.type }).abortSignal(signal)
  if (articles.error) throw articles.error
  return { study, grids, references, rows, library, archives, articles: articlesSchema.parse(articles.data), findings: (findings.data ?? []).map(row => ({ id: row.id, label: row.description })), owners: (owners.data ?? []).map(row => ({ id: row.id, label: row.nom })) }
}

export function CloudEditor({ studyId, context, close }: { studyId: string; context: AccessContext; close: () => void }) {
  const { i18n } = useTranslation()
  const en = i18n.language === 'en'
  const [data, setData] = useState<Awaited<ReturnType<typeof loadEditor>> | null>()
  const [actor, setActor] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    void loadEditor(studyId, context, controller.signal).then(
      value => { if (!controller.signal.aborted) setData(value) },
      () => { if (!controller.signal.aborted) setData(null) },
    )
    void supabase?.auth.getSession().then(result => {
      if (!controller.signal.aborted) setActor(result.data.session?.user.id ?? '')
    })
    return () => controller.abort()
  }, [studyId, context])
  async function reload() {
    setData(await loadEditor(studyId, context, new AbortController().signal))
  }
  return <>
    <button className="auth-secondary" onClick={close}>{en ? 'Back to studies' : 'Retour aux études'}</button>
    {data === undefined && <p role="status">{en ? 'Loading study…' : 'Chargement de l’étude…'}</p>}
    {data === null && <p role="alert">{en ? 'Study unavailable' : 'Étude indisponible'}</p>}
    {data && <AmdecEditor study={data.study} references={data.references} grids={data.grids} library={data.library} owners={data.owners} findings={data.findings} actor={actor} files={cloudFiles} archives={data.archives} articles={data.articles}
      canEdit={can(context,'amdec','U')} canValidate={can(context,'amdec','V')} canManage={can(context,'modeles','G')}
      renderFinding={can(context,'ecart','C') ? version => <Nonconformity key={version} version={version} refresh={reload} /> : undefined}
      onSave={async (version, content) => {
        const revision = data.rows.find(row => row.id === version)!.amdec_revision
        const result = await supabase!.rpc('amdec_enregistrer', { p_version: version, p_revision: revision, p_contenu: content })
        if (result.error) throw result.error
        await reload()
      }}
      onWorkflow={async (version, action) => {
        if (action === 'submit' && data.study.versions.find(row => row.id === version)?.content.risks.some(risk => !risk.grid)) {
          throw new Error('Validated AP grid required')
        }
        const result = await supabase!.rpc('amdec_workflow', { p_version: version,
          p_revision: data.rows.find(row => row.id === version)!.amdec_revision, p_action: action })
        if (result.error) throw result.error
        await reload()
      }}
      onArticle={async entry => {
        const result = await supabase!.rpc('amdec_entree_publier', { p_projet: context.projet_id!, p_type: data.study.type,
          p_titre: entry.titre, p_genre: entry.genre, p_texte: entry.texte })
        if (result.error) throw result.error
        await reload()
      }}
      onLibrary={async entry => {
        const result = await supabase!.rpc('amdec_catalogue', { p_projet: context.projet_id!, p_type: data.study.type,
          p_titre: entry.title, p_genre: entry.kind, p_contenu: entry.content })
        if (result.error) throw result.error
        await reload()
      }}
      onGrid={async grid => {
        const result = await supabase!.rpc('amdec_grille', { p_projet: context.projet_id!,
          p_donnees: grid.data as Json, ...(grid.status === 'validated' && { p_valider: grid.id }) })
        if (result.error) throw result.error
        await reload()
      }} />}
  </>
}
