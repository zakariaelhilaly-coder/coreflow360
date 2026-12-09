-- Run after the synthetic seed, on a disposable database.
begin;
create function pg_temp.require(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'MSA: %',label; end if;
end $$;

do $$
declare
  quality uuid := md5('demo:qualite-a')::uuid;
  operator_id uuid := md5('demo:operateur-a')::uuid;
  quality_session uuid := md5('m062:quality-session')::uuid;
  operator_session uuid := md5('m062:operator-session')::uuid;
  site_id uuid := md5('demo:site-a')::uuid;
  project_id uuid := md5('demo:projet-a')::uuid;
  instrument_id uuid := md5('demo:instrument')::uuid;
  reserved jsonb;
  certificate_id uuid;
begin
  insert into auth.sessions(id,user_id) values (quality_session,quality),(operator_session,operator_id);
  insert into public.affectation(utilisateur_id,entreprise_id,site_id,projet_id,role_id)
    select quality,md5('demo:entreprise-a')::uuid,site_id,null,'qualite'
    where not exists(select 1 from public.affectation where utilisateur_id=quality and projet_id is null and role_id='qualite');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',operator_id,'session_id',operator_session)::text,true);
  begin
    perform public.msa_reserver_certificat(site_id,instrument_id);
    raise exception 'operator could reserve a certificate';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',quality,'session_id',quality_session)::text,true);
  reserved := public.msa_reserver_certificat(site_id,instrument_id);
  certificate_id := (reserved->>'id')::uuid;
  perform pg_temp.require(coreflow_private.msa_peut_deposer(reserved->>'path'),'reservation belongs to quality actor');
  perform pg_temp.require(not coreflow_private.msa_peut_deposer('certificats/wrong.pdf'),'unreserved path denied');
  begin
    perform public.msa_enregistrer_etalonnage(certificate_id,now(),now()+interval '1 day','accepte');
    raise exception 'missing object accepted';
  exception when invalid_parameter_value then null; end;
  insert into storage.objects(bucket_id,name,metadata) values ('coreflow-documents-prives',reserved->>'path',
    '{"mimetype":"application/pdf","size":127}');
  perform pg_temp.require(public.msa_enregistrer_etalonnage(certificate_id,now(),now()+interval '1 day','accepte')=certificate_id,
    'private object finalizes once');
  perform pg_temp.require(not coreflow_private.msa_peut_deposer(reserved->>'path'),'finalized reservation is consumed');
  perform public.msa_preparer_echeances(interval '2 days');
  perform pg_temp.require((select count(*)=1 from public.outbox_evenement
    where objet_id=certificate_id and type='echeance_etalonnage'),'upcoming event prepared');
  perform pg_temp.require(public.msa_preparer_echeances(interval '2 days')=0,'deadline preparation idempotent');
  perform public.msa_versionner_criteres(project_id,'anova','{"maxPercentRR":10}','fixture revision 1');
  perform public.msa_versionner_criteres(project_id,'anova','{"maxPercentRR":15}','fixture revision 2');
  perform pg_temp.require((select count(*)=2 from coreflow_private.msa_criteres where projet_id=project_id),'criteria accumulate versions');
  begin
    update coreflow_private.msa_criteres set seuils='{}' where projet_id=project_id;
    raise exception 'criteria were mutable';
  exception when check_violation then null; end;
end $$;
rollback;
