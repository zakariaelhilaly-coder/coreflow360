-- Apply after the combined migrations and the synthetic seed. The transaction rolls back.
begin;
create function pg_temp.require(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'SPC: %',label; end if;
end $$;

do $$
declare
  actor uuid := md5('demo:operateur-a')::uuid;
  suspended_actor uuid := md5('demo:suspendu-a')::uuid;
  actor_session uuid := md5('spc08:session')::uuid;
  other_session uuid := md5('spc08:other-session')::uuid;
  project uuid := md5('demo:projet-a')::uuid;
  config uuid := md5('spc08:config')::uuid;
  sync uuid := md5('spc08:sync')::uuid;
  payload jsonb;
  computed jsonb := '{"engineVersion":"1.0.0","signals":[{"series":"primary","rule":"N1"}],"outOfSpec":[]}'::jsonb;
  start_at timestamptz := now()-interval '20 minutes';
  original jsonb;
  accepted_group uuid;
  accepted_alert uuid;
  atelier_actor uuid := md5('demo:atelier-a')::uuid;
  quality_actor uuid := md5('demo:qualite-a')::uuid;
  atelier_session uuid := md5('spc08:atelier-session')::uuid;
  quality_session uuid := md5('spc08:quality-session')::uuid;
  snapshot_before text;
begin
  insert into auth.sessions(id,user_id) values(actor_session,actor),(other_session,suspended_actor),(atelier_session,atelier_actor),(quality_session,quality_actor);
  perform pg_temp.require(not has_function_privilege('authenticated','public.spc_confirmer(uuid,uuid,jsonb,text,text,jsonb)','EXECUTE'),
    'the browser cannot commit supplied statistics');
  perform pg_temp.require(not has_function_privilege('authenticated','coreflow_private.msa_qualification(uuid,uuid,uuid,text,text,timestamptz,boolean)','EXECUTE'),
    'operator gate is private');
  insert into public.configuration_spc(id,suivi_id,projet_id,revision_caracteristique_id,type_carte,limites,regles,
    effectif,version_moteur,reference_statistique,date_effet,statut,domaine_msa)
    values(config,md5('demo:suivi')::uuid,project,md5('demo:revision')::uuid,'Xbar-R',
      '{"chart":"Xbar-R","version":"1.0.0","size":3,"primary":{"center":12,"lower":11.9,"upper":12.1}}','["N1"]',
      3,'1.0.0','SPC08 fixture',start_at,'active','atelier');
  begin
    update public.configuration_spc set regles='[]' where id=config;
    raise exception 'active configuration was mutable';
  exception when check_violation then null; end;
  begin
    perform public.spc_entree_confirmation(config,suspended_actor,other_session);
    raise exception 'suspended membership admitted';
  exception when insufficient_privilege then null; end;
  perform pg_temp.require(jsonb_array_length(public.spc_entree_confirmation(config,actor,actor_session)->'history')=0,'operator snapshot');
  payload := jsonb_build_object('syncId',sync,'configurationId',config,'lineId',md5('demo:ligne')::uuid,
    'orderId',md5('demo:of')::uuid,'instrumentId',md5('demo:instrument')::uuid,
    'measuredAt',now()-interval '15 minutes','unit','mm','sample','[12,12,12]'::jsonb);
  original := public.spc_confirmer(actor,actor_session,payload,repeat('a',64),md5('[]'),computed);
  perform pg_temp.require(original->>'status'='refused','insufficient MSA blocks measurement');
  perform pg_temp.require(public.spc_confirmer(actor,actor_session,payload,repeat('a',64),md5('[]'),computed)=original,'same UUID and fingerprint replay');
  perform pg_temp.require(public.spc_confirmer(actor,actor_session,payload,repeat('b',64),md5('[]'),computed)->>'status'='conflict','different fingerprint conflicts');
  perform pg_temp.require((select count(*)=1 from public.conflit_sync where operation_sync_id=sync),'conflict persisted');
  perform pg_temp.require(not exists(select 1 from public.sous_groupe where operation_sync_id=sync),'refused group not inserted');

  update public.instrument set statut_operationnel='disponible' where id=md5('demo:instrument')::uuid;
  -- Use a second proof fixture by declaring this test instrument's MSA inapplicable with a reason.
  update public.instrument set msa_applicable=false, justification_non_applicabilite='fixture: proof case'
    where id=md5('demo:instrument')::uuid;
  sync := md5('spc08:accepted')::uuid;
  payload := jsonb_set(payload,'{syncId}',to_jsonb(sync));
  original := public.spc_confirmer(actor,actor_session,payload,repeat('c',64),md5('[]'),computed);
  perform pg_temp.require(original->>'status'='confirmed','valid operator Smart Gate');
  perform pg_temp.require(public.spc_confirmer(actor,actor_session,payload,repeat('c',64),md5('[]'),computed)=original,'confirmed replay');
  perform pg_temp.require((select count(*)=3 from public.mesure_spc m join public.sous_groupe g on g.id=m.groupe_id
    where g.operation_sync_id=sync and m.utilisateur_id=actor),'operator measurement trace');
  perform pg_temp.require((select count(*)=1 from public.outbox_evenement e join public.alerte a on a.id=e.objet_id
    join public.sous_groupe g on g.id=a.groupe_id where g.operation_sync_id=sync),'one transactional outbox event');
  begin
    perform public.spc_confirmer(actor,actor_session,
      jsonb_set(payload,'{syncId}',to_jsonb(md5('spc08:stale')::uuid)),repeat('d',64),md5('[]'),computed);
    raise exception 'stale snapshot admitted';
  exception when serialization_failure then null; end;
  select id into strict accepted_group from public.sous_groupe where operation_sync_id=sync;
  select id into strict accepted_alert from public.alerte where groupe_id=accepted_group;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',actor_session)::text,true);
  perform pg_temp.require(jsonb_array_length(public.spc_atelier(project,config)->'groups')=1,'operator project read');
  begin
    perform public.spc_atelier(md5('demo:projet-b')::uuid,config);
    raise exception 'cross-company read admitted';
  exception when insufficient_privilege then null; end;
  perform public.spc_reaction(accepted_alert,'accuser');
  perform public.spc_reaction(accepted_alert,'reagir','isolate the batch');
  begin
    perform public.spc_reaction(accepted_alert,'valider');
    raise exception 'operator closed own reaction';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',atelier_actor,'session_id',atelier_session)::text,true);
  perform public.spc_reaction(accepted_alert,'valider');
  perform pg_temp.require((select etat='cloturee' from public.alerte where id=accepted_alert),'authorized reaction completion');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',quality_actor,'session_id',quality_session)::text,true);
  snapshot_before := public.spc_entree_confirmation(config,actor,actor_session)->>'snapshot';
  perform public.spc_evenement(accepted_group,'correction','relecture',1,12.02);
  perform pg_temp.require((select count(*)=2 from public.mesure_spc where groupe_id=accepted_group and numero=1),
    'original and corrected reading remain present');
  perform pg_temp.require((public.spc_entree_confirmation(config,actor,actor_session)->>'snapshot')<>snapshot_before,
    'correction invalidates stale calculation snapshot');
  perform pg_temp.require(jsonb_array_length(public.spc_atelier(project,config)->'events')=1,'correction replay event is visible');
end $$;
set constraints all immediate;
rollback;
