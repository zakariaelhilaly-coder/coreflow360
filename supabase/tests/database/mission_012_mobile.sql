begin;
create function pg_temp.mobile_require(ok boolean, label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'Mobile: %',label; end if; end $$;

do $$
declare
  actor uuid:=md5('demo:operateur-a')::uuid;
  suspended uuid:=md5('demo:suspendu-a')::uuid;
  actor_session uuid:=gen_random_uuid();
  other_session uuid:=gen_random_uuid();
  p uuid:=md5('demo:projet-a')::uuid;
  c uuid:=gen_random_uuid();
  l uuid:=md5('demo:ligne')::uuid;
  o uuid:=md5('demo:of')::uuid;
  i uuid:=md5('demo:instrument')::uuid;
  permit jsonb;
  operations bigint;
begin
  perform pg_temp.mobile_require(not has_function_privilege('anon','public.mobile_preparer_spc(uuid,uuid,uuid,uuid)','execute'),'anonymous denied');
  insert into auth.sessions(id,user_id) values(actor_session,actor),(other_session,suspended);
  insert into public.configuration_spc(id,suivi_id,projet_id,revision_caracteristique_id,type_carte,limites,regles,
    effectif,version_moteur,reference_statistique,date_effet,statut,domaine_msa)
    values(c,md5('demo:suivi')::uuid,p,md5('demo:revision')::uuid,'Xbar-R',
      '{"chart":"Xbar-R","version":"1.0.0","size":3,"primary":{"center":12,"lower":11.9,"upper":12.1}}','["N1"]',
      3,'1.0.0','SPC12 fixture',now()-interval '15 minutes','active','atelier');
  select count(*) into operations from public.operation_sync;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',actor_session)::text,true);
  permit:=public.mobile_preparer_spc(p,c,l,o);
  perform pg_temp.mobile_require(permit->'qualification'->>'status'='preuve_insuffisante','missing qualification under operator scope');
  perform pg_temp.mobile_require(permit->'scope'->>'actor'=actor::text and permit->>'instrument'=i::text,'exact scope and gauge');
  perform pg_temp.mobile_require(permit->>'revision'=md5('demo:revision')::uuid::text and permit->>'domain'='atelier','exact revision and domain');
  begin
    perform public.mobile_preparer_spc(p,c,l,gen_random_uuid());
    raise exception 'Unknown order admitted';
  exception when check_violation then null; end;
  begin
    perform public.mobile_preparer_spc(md5('demo:projet-b')::uuid,c,l,o);
    raise exception 'Cross-company context admitted';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims','{}',true);
  update public.instrument set statut_operationnel='disponible',msa_applicable=false,justification_non_applicabilite='fixture'
    where id=i;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',actor_session)::text,true);
  permit:=public.mobile_preparer_spc(p,c,l,o);
  perform pg_temp.mobile_require(permit->'qualification'->>'status'='accepte','approved exact tuple');
  perform pg_temp.mobile_require(permit->'qualification'->>'calibration' is not null,'retained evidence');
  perform pg_temp.mobile_require((select count(*) from public.operation_sync)=operations,'read-only snapshot');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',suspended,'session_id',other_session)::text,true);
  begin
    perform public.mobile_preparer_spc(p,c,l,o);
    raise exception 'Suspended operator admitted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
