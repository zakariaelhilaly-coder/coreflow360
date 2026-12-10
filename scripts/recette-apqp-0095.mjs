import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const projectRef = 'vhctztszenvqumicitxm'
const origin = 'https://' + projectRef + '.supabase.co'
if (!process.argv.includes('--exclusive-window-confirmed')) {
  throw new Error('Confirm the exclusive q-nexus-test window and run the preflight first.')
}
const fixturePath = process.env.QNEXUS_0095_FIXTURE
const publicKey = process.env.QNEXUS_0095_PUBLISHABLE_KEY
assert.ok(fixturePath && publicKey, 'Provide the fixture file and the publishable key via environment variables.')
const fixture = JSON.parse(readFileSync(fixturePath,'utf8').replace(/^\uFEFF/,''))
const checkTarget = () => {
  assert.equal(fixture.projectRef,projectRef)
  assert.equal(readFileSync('supabase/.temp/project-ref','utf8').trim(),projectRef)
}
checkTarget()
const guardedFetch = (input, options) => {
  checkTarget()
  assert.equal(new URL(typeof input==='string'||input instanceof URL?input:input.url).origin,origin)
  return fetch(input,{...options,redirect:'error'})
}
const client = () => createClient(origin,publicKey,{
  auth:{persistSession:false,autoRefreshToken:false},
  global:{fetch:guardedFetch},
})
const verify = (reply,label) => {
  if(reply.error) throw new Error(label+' failed with '+(reply.error.code??reply.error.status??'unknown'))
  return reply.data
}
const refuse = async (operation, code, reason) => {
  const {error}=await operation
  assert.ok([code].flat().includes(error?.code), 'Unexpected rejection code: ' + error?.code)
  if(reason) assert.ok(error.message?.includes(reason))
}
const rpc = async (actor,name,args) => verify(await actor.rpc(name,args),name)
const sessions=[]
const accounts={}
try {
  for(const kind of ['template_author','template_approver','author','reviewer','approver','outsider']) {
    const email=fixture.accounts?.[kind]
    const password=process.env['QNEXUS_0095_'+kind.toUpperCase()+'_PASSWORD']
    assert.match(email,/@example\.invalid$/)
    assert.ok(password,'Missing synthetic account password for '+kind)
    const actor=client()
    const session=verify(await actor.auth.signInWithPassword({email,password}),'Auth '+kind)
    accounts[kind]={actor,id:session.user.id}
    sessions.push(actor)
  }
  assert.notEqual(accounts.template_author.id,accounts.template_approver.id)
  assert.equal(new Set(['author','reviewer','approver','outsider'].map(k=>accounts[k].id)).size,4)
  const {author,reviewer,approver,outsider,template_author,template_approver}=accounts
  const name='RECETTE SYNTHÉTIQUE 009.5 '+randomUUID().slice(0,8)
  const site=fixture.siteId
  const catalogue=await rpc(author.actor,'apqp_catalogue',{p_site:site})
  assert.ok(catalogue.products.some(p=>p.id===fixture.productId),'Fixture product is scoped to site')
  assert.ok(catalogue.owners[fixture.siteOwnerId],'Fixture responsible is scoped to site')
  await refuse(outsider.actor.rpc('apqp_catalogue',{p_site:site}),'42501')
  await refuse(client().rpc('apqp_catalogue',{p_site:site}),['42501','PGRST202'])

  const phases=[
    {label:'Planification',weight:2,deliverables:['Charter','Requirements'],milestones:[{label:'M1',checks:['Requirements reviewed']}]},
    {label:'Conception produit',weight:3,deliverables:['Design file'],milestones:[{label:'M2',checks:['Design checked']}]},
    {label:'Conception processus',weight:3,deliverables:['Flow','Control plan'],milestones:[{label:'M3',checks:['Flow checked']}]},
    {label:'Validation',weight:2,deliverables:['Validation report'],milestones:[{label:'M4',checks:['Validation complete']}]},
    {label:'Suivi',weight:1,deliverables:['Launch review']},
  ]
  const template=await rpc(template_author.actor,'apqp_modele',{p_site:site,p_action:'creer',p_id:null,p_client:name,p_type:'client',p_contenu:{phases}})
  const approve={p_site:site,p_action:'approuver',p_id:template}
  await refuse(template_author.actor.rpc('apqp_modele',approve),'23514','apqp_model_review_denied')
  const body={p_site:site,p_modele:template,p_produit:fixture.productId,p_titre:name,p_client:'Atlas Motors fictif',
    p_responsable:fixture.siteOwnerId,p_debut:'2026-12-09',p_fin:'2026-12-20'}
  await refuse(author.actor.rpc('apqp_creer',body),'23514','apqp_template_not_approved')
  await rpc(template_approver.actor,'apqp_modele',approve)
  await refuse(author.actor.rpc('apqp_creer',{...body,p_debut:'2026-12-21'}),'23514','apqp_dates_reversed')
  await refuse(outsider.actor.rpc('apqp_creer',body),'42501')
  await refuse(author.actor.rpc('apqp_creer',{...body,p_responsable:outsider.id}),'23514','apqp_owner_out_of_scope')
  const project=await rpc(author.actor,'apqp_creer',body)
  const fetchRows=async(table,cols)=>verify(await author.actor.from(table).select(cols).eq('projet_id',project),table)
  const phaseRows=(await fetchRows('phase','id,numero,debut,echeance,apqp_revision')).sort((a,b)=>a.numero-b.numero)
  const deliverables=await fetchRows('livrable','id,libelle,phase_id,apqp_revision')
  const milestones=await fetchRows('jalon','id,phase_id,statut,checklist,apqp_revision')
  assert.equal(phaseRows.length,5); assert.equal(deliverables.length,7); assert.equal(milestones.length,4)
  assert.equal(phaseRows[0].debut,body.p_debut); assert.equal(phaseRows.at(-1).echeance,body.p_fin)
  assert.ok(phaseRows.every(row=>row.debut&&row.echeance))
  const params=(action,id,data)=>({p_projet:project,p_action:action,p_id:id,p_data:data})
  const change=(session,action,id,data)=>rpc(session.actor,'apqp_modifier',params(action,id,data))
  const [first,second]=phaseRows
  const competing=(status)=>author.actor.rpc('apqp_modifier',params('phase',first.id,
    {expected:first.apqp_revision,status,start:first.debut,due:first.echeance}))
  const writes=await Promise.all([competing('en_cours'),competing('termine')])
  assert.equal(writes.filter(result=>!result.error).length,1)
  assert.equal(writes.find(result=>result.error)?.error.code,'40001')
  await change(author,'dependance',first.id,{after:second.id})
  await refuse(author.actor.rpc('apqp_modifier',params('dependance',second.id,{after:first.id})),'23514','apqp_dependency_cycle')
  const milestone=milestones.find(row=>row.phase_id===first.id)
  assert.ok(milestone)
  const gateData={label:'M1',checks:[{label:'Requirements reviewed',done:true}],expected:milestone.apqp_revision}
  await change(author,'editer_jalon',milestone.id,gateData)
  await change(author,'soumettre_jalon',milestone.id,{decision:'go',reason:'Synthetic test',expected:1})
  await refuse(author.actor.rpc('apqp_modifier',params('verifier_jalon',milestone.id,{attestation:true})),'23514')
  await change(reviewer,'verifier_jalon',milestone.id,{attestation:true})
  await refuse(reviewer.actor.rpc('apqp_modifier',params('approuver_jalon',milestone.id,{attestation:true})),'23514')
  await refuse(approver.actor.rpc('apqp_modifier',params('approuver_jalon',milestone.id,{attestation:true})),'23514','apqp_readiness_failed')
  for(const row of deliverables.filter(d=>d.phase_id===first.id)) {
    await change(author,'livrable',row.id,{label:row.libelle,status:'termine',expected:row.apqp_revision})
  }
  await change(approver,'approuver_jalon',milestone.id,{attestation:true})
  const revision=await change(author,'caracteristique',null,{reference:'CC-0095',label:'Synthetic bore',category:'CC',kind:'variable',unit:'mm',lower:11,upper:13})
  await change(reviewer,'publier_revision',revision,{attestation:true})
  const old=verify(await author.actor.from('revision_caracteristique').select('caracteristique_id').eq('id',revision).single(),'first revision')
  const revised=await change(author,'revision',old.caracteristique_id,{label:'Synthetic bore V2',category:'CC',kind:'variable',unit:'mm',lower:11.5,upper:12.5})
  const history=verify(await author.actor.from('revision_caracteristique')
    .select('id,numero,statut').eq('caracteristique_id',old.caracteristique_id).order('numero'),'revision history')
  assert.deepEqual(history,[{id:revision,numero:1,statut:'publie'},{id:revised,numero:2,statut:'brouillon'}])
  assert.deepEqual(await rpc(author.actor,'apqp_impacts',{p_caracteristique:old.caracteristique_id}),[])
  if(fixture.linkedCharacteristicId) {
    assert.ok((await rpc(author.actor,'apqp_impacts',{p_caracteristique:fixture.linkedCharacteristicId})).length>0)
    assert.deepEqual(await rpc(outsider.actor,'apqp_impacts',{p_caracteristique:fixture.linkedCharacteristicId}),[])
  }
  console.log(JSON.stringify({target:projectRef,project,phases:5,deliverables:7,milestones:4,results:[
    'scoped catalog', 'template approval', 'date rejection', 'concurrent edit', 'cycle rejection',
    'readiness gate', 'actor separation', 'revision history', 'impact RLS',
  ],visibleLinkedImpactTested:Boolean(fixture.linkedCharacteristicId)}))
} finally {
  await Promise.allSettled(sessions.map(actor=>actor.auth.signOut({scope:'local'})))
}
