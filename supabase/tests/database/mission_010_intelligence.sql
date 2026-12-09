begin;
do $$
declare
  ent uuid := md5('demo:entreprise-a')::uuid;
  site uuid := md5('demo:site-a')::uuid;
  p uuid := md5('demo:projet-a')::uuid;
  who uuid := md5('demo:qualite-a')::uuid;
  other_user uuid := md5('demo:qualite-b')::uuid;
  session_id uuid := gen_random_uuid();
  outsider_session uuid := gen_random_uuid();
  line_id uuid;
  config_id uuid;
  verdict jsonb;
begin
  if has_function_privilege('anon','public.qualite_contexte_spc(uuid,uuid,uuid,uuid,uuid,timestamptz)','execute')
    then raise exception 'Anonymous function access'; end if;
  select g.configuration_id,g.ligne_id into strict config_id,line_id from public.sous_groupe g where projet_id=p limit 1;
  insert into auth.sessions(id,user_id) values(session_id,who),(outsider_session,other_user);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',who,'session_id',session_id)::text,true);
  verdict := public.qualite_contexte_spc(ent,site,p,config_id,line_id,now());
  if verdict is distinct from '{"plan":"insufficient","domain":"insufficient","revision":"pass"}'::jsonb
    then raise exception 'Unexpected legacy verdict: %',verdict; end if;
  if public.qualite_contexte_spc(ent,site,p,config_id,gen_random_uuid(),now())
    is distinct from '{"plan":"insufficient","domain":"insufficient","revision":"insufficient"}'::jsonb
    then raise exception 'Unknown line returned information'; end if;
  begin
    perform public.qualite_contexte_spc(ent,md5('demo:site-b')::uuid,p,config_id,line_id,now());
    raise exception 'Cross-site mismatch admitted';
  exception when insufficient_privilege then null; end;
  begin
    perform public.qualite_contexte_spc(ent,site,md5('demo:projet-c')::uuid,config_id,line_id,now());
    raise exception 'Cross-project mismatch admitted';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',other_user,'session_id',outsider_session)::text,true);
  begin
    perform public.qualite_contexte_spc(ent,site,p,config_id,line_id,now());
    raise exception 'Cross-company actor admitted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
