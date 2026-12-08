begin;
insert into auth.sessions(id,user_id,created_at,updated_at)
select md5('msa:'||id)::uuid,id,now(),now() from public.utilisateur
where id in (md5('demo:qualite-a')::uuid,md5('demo:verification-a')::uuid,md5('demo:qualite-b')::uuid,md5('demo:suspendu-a')::uuid);
update public.instrument set statut_operationnel='disponible' where id=md5('demo:instrument')::uuid;
create function pg_temp.msa_actor(p text) returns void language plpgsql as $$
declare actor uuid:=md5('demo:'||p)::uuid;
begin
  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'session_id',md5('msa:'||actor)::uuid)::text,true);
end $$;

set local role authenticated;
select pg_temp.msa_actor('qualite-a');
do $$
declare etude uuid; r jsonb; p uuid:=md5('demo:projet-a')::uuid; i uuid:=md5('demo:instrument')::uuid;
  caract uuid:=md5('demo:revision')::uuid; o uuid:=md5('demo:operateur-a')::uuid;
begin
  r:=public.msa_qualification(i,p,caract,'contact','diametre',now());
  if r->>'status'<>'preuve_insuffisante' then raise exception 'Certificate alone qualified the instrument'; end if;
  etude:=public.msa_creer_etude(p,i,caract,'Recette SQL MSA','anova','contact','diametre',.2);
  perform set_config('test.msa.etude',etude::text,true);
  if public.msa_sauver_mesure(etude,0,'p1',o,1,10,null,null,null)<>1 then raise exception 'incorrect revision'; end if;
  begin
    perform public.msa_sauver_mesure(etude,0,'p1',o,2,10,null,null,null);
    raise exception 'stale write allowed';
  exception when serialization_failure then null; end;
  begin
    perform public.msa_sauver_mesure(etude,1,'p1',o,1,11,null,null,null);
    raise exception 'unexplained correction allowed';
  exception when invalid_parameter_value then null; end;
  perform public.msa_sauver_mesure(etude,1,'p1',o,1,11,null,null,'Transcription');
  r:=public.msa_entree_analyse(etude);
  if (r->>'revision')::int<>2 or (r#>>'{request,rows,0,value}')::numeric<>11 then raise exception 'incorrect analysis input'; end if;
  begin
    perform public.msa_importer_mesures(etude,2,jsonb_build_array(
      jsonb_build_object('part','import','operator',o,'trial',2,'value',10),
      jsonb_build_object('part','import','operator',o,'trial',3,'value','invalid')));
    raise exception 'partial import allowed';
  exception when invalid_text_representation then null; end;
  r:=public.msa_entree_analyse(etude);
  if (r->>'revision')::int<>2 or jsonb_array_length(r#>'{request,rows}')<>1 then
    raise exception 'failed import was partially committed';
  end if;
  if public.msa_importer_mesures(etude,2,jsonb_build_array(
      jsonb_build_object('part','import','operator',o,'trial',2,'value',10)))<>3 then
    raise exception 'valid import did not advance revision';
  end if;
  begin
    perform public.msa_enregistrer_analyse(etude,2,auth.uid(),'{}');
    raise exception 'client could persist an official result';
  exception when insufficient_privilege then null; end;
end $$;

select pg_temp.msa_actor('qualite-b');
do $$ begin
  begin
    perform public.msa_qualification(md5('demo:instrument')::uuid,md5('demo:projet-a')::uuid,md5('demo:revision')::uuid,'contact','diametre',now());
    raise exception 'cross-company access allowed';
  exception when insufficient_privilege then null; end;
end $$;

select pg_temp.msa_actor('suspendu-a');
do $$ begin
  begin
    perform public.msa_qualification(md5('demo:instrument')::uuid,md5('demo:projet-a')::uuid,md5('demo:revision')::uuid,'contact','diametre',now());
    raise exception 'suspended membership authorized';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Synthetic engine output tests the SQL boundary only.
select public.msa_enregistrer_analyse(current_setting('test.msa.etude')::uuid,3,md5('demo:qualite-a')::uuid,
  '{"engine":"q-nexus-msa/1.0.0","result":{"method":"anova","ndc":5,"components":{"gage":{"studyVariationPct":8}}}}');
set local role authenticated;
select pg_temp.msa_actor('qualite-a');
select public.msa_workflow(current_setting('test.msa.etude')::uuid,3,'submit','conditionnel','Vérifier le montage',
  now()+interval '5 days','{"reference":"Critère de test","version":"1","rule":"test technique"}');
do $$ begin
  begin
    perform public.msa_workflow(current_setting('test.msa.etude')::uuid,3,'verify');
    raise exception 'self verification allowed';
  exception when check_violation then null; end;
  begin
    perform public.msa_sauver_mesure(current_setting('test.msa.etude')::uuid,3,'p2',auth.uid(),1,11,null,null,null);
    raise exception 'submitted measurements mutable';
  exception when check_violation then null; end;
end $$;
select pg_temp.msa_actor('verification-a');
select public.msa_workflow(current_setting('test.msa.etude')::uuid,3,'verify');
do $$ begin
  begin
    perform public.msa_workflow(current_setting('test.msa.etude')::uuid,3,'approve');
    raise exception 'same verifier and approver allowed';
  exception when check_violation then null; end;
end $$;
reset role;

do $$ begin
  if not exists(select 1 from public.audit_log where action='msa.correction'
    and objet=current_setting('test.msa.etude') and (avant->>'valeur')::numeric=10 and (apres->>'valeur')::numeric=11) then
    raise exception 'original measurement not retained';
  end if;
end $$;
rollback;
