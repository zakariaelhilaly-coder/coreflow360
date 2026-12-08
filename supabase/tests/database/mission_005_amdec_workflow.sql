begin;
create function pg_temp.refuse(statement text, expected text) returns void language plpgsql as $$
begin
  execute statement;
  raise exception 'Refus attendu (%)',expected;
exception when others then
  if sqlstate<>expected then raise; end if;
end $$;
create function pg_temp.exige(value boolean) returns void language plpgsql as $$
begin
  if value is distinct from true then raise exception 'Assertion AMDEC en échec'; end if;
end $$;
create function pg_temp.acteur(nom text) returns void language sql as $$
  select set_config('request.jwt.claim.sub',md5('demo:'||nom)::uuid::text,true);
  select set_config('request.jwt.claims',jsonb_build_object('session_id',md5('005bis:'||nom)::uuid)::text,true);
$$;
insert into auth.sessions(id,user_id,created_at,updated_at)
select md5('005bis:'||nom)::uuid,md5('demo:'||nom)::uuid,now(),now()
from unnest(array['qualite-a','verification-a','admin-a','qualite-b','atelier-a']) nom;
insert into public.affectation(utilisateur_id,entreprise_id,site_id,projet_id,role_id)
values(md5('demo:atelier-a')::uuid,md5('demo:entreprise-a')::uuid,md5('demo:site-a')::uuid,
  md5('demo:projet-a')::uuid,'qualite');

set local role authenticated;
select pg_temp.acteur('admin-a');
select set_config('amdec.pending',public.amdec_grille(md5('demo:projet-a')::uuid,
  (select jsonb_build_object('format','action-priority-v1','source','Fictive non normative',
    'entries',jsonb_agg(jsonb_build_object('s',s,'o',o,'d',d,'ap',case when s=8 and o=4 and d=5 then 'H' else 'L' end)))
   from generate_series(1,10) s cross join generate_series(1,10) o cross join generate_series(1,10) d))::text,true);
select set_config('amdec.grid',public.amdec_grille(md5('demo:projet-a')::uuid,null,current_setting('amdec.pending')::uuid)::text,true);
select pg_temp.refuse($q$ select public.amdec_grille(md5('demo:projet-a')::uuid,null,current_setting('amdec.pending')::uuid) $q$,'23514');
select set_config('amdec.entry',public.amdec_catalogue(md5('demo:projet-a')::uuid,'PFMEA','Usure','risk','{"mode":"Écart cote"}')::text,true);
select public.amdec_catalogue(md5('demo:projet-a')::uuid,'PFMEA','Usure','risk','{"mode":"Usure alternative"}');
select set_config('amdec.template',public.amdec_catalogue(md5('demo:projet-a')::uuid,'PFMEA','Modèle test','template','{"scope":"Initial"}')::text,true);
select set_config('amdec.article',public.amdec_entree_publier(md5('demo:projet-a')::uuid,'PFMEA','cause','Usure plaquette','Usure')::text,true);
select public.amdec_entree_publier(md5('demo:projet-a')::uuid,'PFMEA','cause','Usure plaquette','Réglage de plaquette');
select pg_temp.acteur('qualite-a');
select pg_temp.refuse($q$ select public.amdec_grille(md5('demo:projet-a')::uuid,null) $q$,'42501');
select public.amdec_creer_etude(md5('demo:projet-a')::uuid,'PFMEA','Recette sept étapes','Périmètre',md5('demo:processus')::uuid);
select set_config('amdec.version',(select v.id::text from public.version_document v join public.document d on d.id=v.document_id
  where d.libelle='Recette sept étapes'),true);
select set_config('amdec.content',jsonb_build_object('scope','Tournage','template',current_setting('amdec.template')::uuid,'objective','Maîtriser le diamètre','team','Équipe',
  'structure',jsonb_build_array(jsonb_build_object('id',md5('005:structure')::uuid,'title','Tournage','parent',null,
    'operation',md5('demo:operation')::uuid,'category','Machine')),
  'functions',jsonb_build_array(jsonb_build_object('id',md5('005:fonction')::uuid,'structure',md5('005:structure')::uuid,
    'title','Dresser','requirement','12 mm','characteristic',md5('demo:revision')::uuid)),
  'risks',jsonb_build_array(jsonb_build_object('id',md5('005:risque')::uuid,'fn',md5('005:fonction')::uuid,
    'mode','Écart cote','effect','Fuite','cause','Usure','prevention','Changer plaquette','detection','Mesurer',
    'ratings',jsonb_build_object('s',8,'o',4,'d',5),'grid',current_setting('amdec.grid')::uuid,'source',current_setting('amdec.entry')::uuid,'articles',jsonb_build_object('cause',current_setting('amdec.article')::uuid))),
  'actions',jsonb_build_array(jsonb_build_object('id',md5('005:action')::uuid,'risk',md5('005:risque')::uuid,
    'description','Vérifier','kind','detection','owner',md5('demo:qualite-a')::uuid,'due','2027-01-01','evidence','Rapport',
    'state','closed','residual',jsonb_build_object('s',8,'o',2,'d',2))))::text,true);
select public.amdec_enregistrer(current_setting('amdec.version')::uuid,0,current_setting('amdec.content')::jsonb);
select pg_temp.refuse($q$ select public.amdec_enregistrer(current_setting('amdec.version')::uuid,0,current_setting('amdec.content')::jsonb) $q$,'40001');
select pg_temp.refuse($q$ select public.amdec_enregistrer(current_setting('amdec.version')::uuid,1,
  jsonb_set(current_setting('amdec.content')::jsonb,'{structure,0,parent}',to_jsonb(md5('005:structure')::uuid))) $q$,'23514');
select pg_temp.acteur('qualite-b');
select pg_temp.refuse($q$ select public.amdec_enregistrer(current_setting('amdec.version')::uuid,1,current_setting('amdec.content')::jsonb) $q$,'42501');
select pg_temp.acteur('qualite-a');
select pg_temp.exige((select count(*)=1 from public.amdec_journal(current_setting('amdec.version')::uuid,md5('005:action')::uuid)));
select set_config('amdec.proof',public.amdec_preuve_reserver(current_setting('amdec.version')::uuid,md5('005:action')::uuid,'preuve.pdf',100)::text,true);
-- Supabase Storage v1.100.1: preflight payload from Uploader.prepareUpload.
select pg_temp.exige(coreflow_private.amdec_preuve_upload(current_setting('amdec.proof')::jsonb->>'path',
  '{"contentLength":100,"mimetype":"application/octet-stream"}'));
select pg_temp.exige(not coreflow_private.amdec_preuve_upload(current_setting('amdec.proof')::jsonb->>'path',
  '{"contentLength":280,"mimetype":"application/octet-stream"}'));
select pg_temp.exige(not coreflow_private.amdec_preuve_upload(current_setting('amdec.proof')::jsonb->>'path',
  '{"mimetype":"application/octet-stream"}'));
select pg_temp.exige(not coreflow_private.amdec_preuve_upload(current_setting('amdec.proof')::jsonb->>'path',
  '{"contentLength":100,"mimetype":"application/octet-stream","contentEncoding":"gzip"}'));
select pg_temp.exige(coreflow_private.amdec_preuve_upload(current_setting('amdec.proof')::jsonb->>'path','{"size":100,"contentLength":100,"mimetype":"application/octet-stream"}'));
select pg_temp.exige(not coreflow_private.amdec_preuve_upload(current_setting('amdec.proof')::jsonb->>'path','{"size":101,"contentLength":100,"mimetype":"application/octet-stream"}'));
select pg_temp.refuse($q$select public.amdec_preuve_confirmer((current_setting('amdec.proof')::jsonb->>'id')::uuid)$q$,'23514');
select set_config('amdec.expired',public.amdec_preuve_reserver(current_setting('amdec.version')::uuid,md5('005:action')::uuid,'expired.pdf',100)::text,true);
reset role;
update public.amdec_preuve set cree_le=now()-interval '2 hours'
  where id=(current_setting('amdec.expired')::jsonb->>'id')::uuid;
insert into storage.objects(bucket_id,name,metadata)
  values('coreflow-documents-prives',current_setting('amdec.expired')::jsonb->>'path',
    '{"size":100,"contentLength":100,"mimetype":"application/octet-stream"}');
set local role service_role;
select pg_temp.exige(exists (select 1 from public.amdec_preuves_a_purger() where id=(current_setting('amdec.expired')::jsonb->>'id')::uuid));
reset role;
set local role authenticated;
select pg_temp.exige(not coreflow_private.amdec_preuve_upload(current_setting('amdec.expired')::jsonb->>'path',
  '{"contentLength":100,"mimetype":"application/octet-stream"}'));
select pg_temp.refuse($q$select public.amdec_preuve_confirmer((current_setting('amdec.expired')::jsonb->>'id')::uuid)$q$,'23514');
select pg_temp.refuse($q$select * from public.amdec_preuves_a_purger()$q$,'42501');
reset role;
insert into storage.objects(bucket_id,name,metadata)
  values('coreflow-documents-prives',current_setting('amdec.proof')::jsonb->>'path','{"contentLength":100,"mimetype":"application/octet-stream"}');
set local role authenticated;
select pg_temp.refuse($q$select public.amdec_preuve_confirmer((current_setting('amdec.proof')::jsonb->>'id')::uuid)$q$,'23514');
reset role;
update storage.objects set metadata='{"size":99,"contentLength":100,"mimetype":"application/octet-stream"}'
  where name=current_setting('amdec.proof')::jsonb->>'path';
set local role authenticated;
select pg_temp.refuse($q$select public.amdec_preuve_confirmer((current_setting('amdec.proof')::jsonb->>'id')::uuid)$q$,'23514');
reset role;
update storage.objects set metadata='{"size":100,"contentLength":100,"mimetype":"application/octet-stream"}'
  where name=current_setting('amdec.proof')::jsonb->>'path';
set local role authenticated;
select pg_temp.acteur('qualite-a');
select public.amdec_preuve_confirmer((current_setting('amdec.proof')::jsonb->>'id')::uuid);
select pg_temp.exige(public.amdec_preuve_lecture((current_setting('amdec.proof')::jsonb->>'id')::uuid) is not null);
select pg_temp.acteur('qualite-b');
select pg_temp.exige(public.amdec_preuve_lecture((current_setting('amdec.proof')::jsonb->>'id')::uuid) is null);
select pg_temp.refuse($q$select * from public.amdec_journal(current_setting('amdec.version')::uuid,md5('005:action')::uuid)$q$,'42501');
select pg_temp.acteur('qualite-a');
select public.amdec_workflow(current_setting('amdec.version')::uuid,1,'submit');
select pg_temp.refuse($q$select public.amdec_preuve_reserver(current_setting('amdec.version')::uuid,md5('005:action')::uuid,'nouvelle.pdf',100)$q$,'23514');
select pg_temp.refuse($q$ select public.amdec_workflow(current_setting('amdec.version')::uuid,1,'verify') $q$,'23514');
select pg_temp.refuse($q$ select public.amdec_enregistrer(current_setting('amdec.version')::uuid,1,current_setting('amdec.content')::jsonb) $q$,'23514');
select pg_temp.acteur('verification-a');
select public.amdec_workflow(current_setting('amdec.version')::uuid,1,'verify');
select pg_temp.refuse($q$ select public.amdec_workflow(current_setting('amdec.version')::uuid,1,'approve') $q$,'23514');
select pg_temp.acteur('atelier-a');
select public.amdec_workflow(current_setting('amdec.version')::uuid,1,'approve');
select public.amdec_workflow(current_setting('amdec.version')::uuid,1,'publish');
select set_config('amdec.risk',public.amdec_ecart_options(current_setting('amdec.version')::uuid)->'risks'->0->>'id',true);
select set_config('amdec.station',public.amdec_ecart_options(current_setting('amdec.version')::uuid)->'stations'->0->>'id',true);
select public.amdec_ecart_creer(current_setting('amdec.version')::uuid,current_setting('amdec.risk')::uuid,
  current_setting('amdec.station')::uuid,'Écart de recette lié à la PFMEA');
select pg_temp.refuse($q$select public.amdec_ecart_creer(current_setting('amdec.version')::uuid,current_setting('amdec.risk')::uuid,
  md5('poste tiers')::uuid,'hors périmètre')$q$,'42501');
select public.amdec_workflow(current_setting('amdec.version')::uuid,1,'revise');
reset role;
select pg_temp.exige(exists (select 1 from public.version_document v join public.risque r on r.version_id=v.id
  join public.action_amdec a on a.risque_id=r.id
  where v.id=current_setting('amdec.version')::uuid and v.statut='publie' and r.ap='H' and a.recotation->>'ap'='L' and exists (
    select 1 from public.mode_defaillance m where m.id=r.mode_id and m.entree_source_id=current_setting('amdec.entry')::uuid)));
select pg_temp.exige(exists (select 1 from public.version_document v join public.version_document n on n.document_id=v.document_id
  where v.id=current_setting('amdec.version')::uuid and n.numero=2 and n.statut='brouillon'));
select pg_temp.exige(exists (select 1 from public.outbox_evenement where type='amdec.action.modifiee'
  and objet_id=md5('005:action')::uuid and payload->>'etat'='closed'));
set local role authenticated;
select pg_temp.acteur('qualite-a');
select pg_temp.exige(jsonb_array_length(public.amdec_lire_normalise(md5('demo:version-amdec')::uuid)->'risks')=1);
rollback;
