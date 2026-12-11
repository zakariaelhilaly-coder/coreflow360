-- Execute on the disposable AX-01 database only.
begin;

create function pg_temp.verify(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'Failed: %',label; end if;
end $$;

create function pg_temp.denied(statement text, expected text) returns void language plpgsql as $$
begin
  begin
    execute statement;
  exception when others then
    if sqlstate=expected then return; end if;
    raise;
  end;
  raise exception 'Expected SQLSTATE %',expected;
end $$;

create function pg_temp.actor(name text) returns void language sql as $$
  select set_config('request.jwt.claim.sub',md5('015:'||name)::uuid::text,true),
    set_config('request.jwt.claims',jsonb_build_object('session_id',md5('015:session:'||name)::uuid)::text,true);
$$;

select set_config('ppap015.version',s.version_id::text,true),
  set_config('ppap015.project',s.projet_id::text,true),set_config('ppap015.dossier',d.id::text,true)
from coreflow_private.ppap_psw s join public.version_document v on v.id=s.version_id
join public.dossier_ppap d on d.document_id=v.document_id
where s.instantane is not null limit 1;

insert into auth.users(id,email)
  select md5('015:'||a)::uuid,a||'@example.invalid' from unnest(array['admin','chef','writer','reviewer','client','outsider']) a;
insert into public.utilisateur(id,nom,email)
  select md5('015:'||a)::uuid,a,a||'@example.invalid' from unnest(array['admin','chef','writer','reviewer','client','outsider']) a;
insert into auth.sessions(id,user_id,created_at,updated_at)
  select md5('015:session:'||a)::uuid,md5('015:'||a)::uuid,now(),now()
  from unnest(array['admin','chef','writer','reviewer','client','outsider']) a;
insert into public.membre_entreprise(utilisateur_id,entreprise_id,type_membre,statut)
  select md5('015:'||a)::uuid,p.entreprise_id,case when a in ('client','outsider') then 'externe' else 'interne' end,'actif'
  from public.projet p cross join unnest(array['admin','chef','writer','reviewer','client','outsider']) a
  where p.id=current_setting('ppap015.project')::uuid;
insert into public.affectation(utilisateur_id,entreprise_id,site_id,projet_id,role_id)
  select md5('015:'||a)::uuid,p.entreprise_id,p.site_id,case when a<>'admin' then p.id end,r
  from public.projet p cross join (values('admin','admin'),('chef','chef'),('writer','qualite'),
    ('reviewer','qualite'),('client','auditeur'),('outsider','auditeur')) f(a,r)
  where p.id=current_setting('ppap015.project')::uuid;
select set_config('ppap015.process',(select id::text from public.processus where projet_id=current_setting('ppap015.project')::uuid limit 1),true);

set local role authenticated;
select pg_temp.actor('writer');
select pg_temp.denied($q$select pg_temp.verify(jsonb_array_length(public.ppap_mandats_catalogue(
  (select site_id from public.projet where id=current_setting('ppap015.project')::uuid)))>0,'site admin catalogue');
select public.ppap_habilitation_responsable_modifier(current_setting('ppap015.dossier')::uuid,
  null,null,null,null,null,'fixture')$q$,'42501');
select pg_temp.denied($q$select public.ppap_mandats_catalogue((select site_id from public.projet
  where id=current_setting('ppap015.project')::uuid))$q$,'42501');
select pg_temp.actor('admin');
select public.ppap_habilitation_responsable_modifier(current_setting('ppap015.dossier')::uuid,
  md5('015:chef')::uuid,current_setting('ppap015.process')::uuid,null,'production',null,'fixture');
select pg_temp.actor('chef');
select pg_temp.verify(jsonb_array_length(public.ppap_responsable_candidats(
  current_setting('ppap015.dossier')::uuid)->'candidats')>0,'authorized project lead candidates');
select public.ppap_responsable_modifier(current_setting('ppap015.dossier')::uuid,md5('015:writer')::uuid,'fixture');
select pg_temp.actor('admin');
select public.ppap_habilitation_responsable_modifier(current_setting('ppap015.dossier')::uuid,
  null,null,null,null,null,'fixture revoke');
select pg_temp.actor('chef');
select pg_temp.denied($q$select public.ppap_responsable_modifier(current_setting('ppap015.dossier')::uuid,
  md5('015:writer')::uuid,'fixture')$q$,'42501');

-- The validated upstream workflow ends in verification. Set up the approved fixture for these tests.
reset role;
set local session_replication_role=replica;
update public.version_document set statut='approuve' where id=current_setting('ppap015.version')::uuid;
set local session_replication_role=origin;
set local role authenticated;
select pg_temp.actor('writer');
select set_config('ppap015.sha',public.ppap_psw_pdf_deposer(current_setting('ppap015.version')::uuid,
  encode(convert_to('%PDF-1.7 synthetic signed PSW fixture','UTF8'),'base64')),true);
select pg_temp.denied($q$select public.ppap_psw_pdf_verifier(current_setting('ppap015.version')::uuid,
  current_setting('ppap015.sha'),'same actor')$q$,'23514');
select pg_temp.actor('reviewer');
select pg_temp.denied($q$select public.ppap_psw_pdf_verifier(current_setting('ppap015.version')::uuid,
  repeat('0',64),'wrong hash')$q$,'23514');
select public.ppap_psw_pdf_verifier(current_setting('ppap015.version')::uuid,current_setting('ppap015.sha'),'fixture verified');

reset role;
insert into coreflow_private.ppap_partage_client(id,version_id,projet_id,destinataire_id,cree_par,demande,expiration,manifeste)
  values(md5('015:share')::uuid,current_setting('ppap015.version')::uuid,current_setting('ppap015.project')::uuid,
    md5('015:client')::uuid,md5('015:writer')::uuid,md5('015:request')::uuid,now()+interval '1 day','[]');

set local role authenticated;
select pg_temp.actor('client');
select pg_temp.denied($q$select public.ppap_client_dossier(md5('015:share')::uuid)$q$,'42501');
select pg_temp.actor('writer');
select pg_temp.denied($q$select public.ppap_mandat_client_modifier(md5('015:share')::uuid,true,'fixture')$q$,'42501');
select pg_temp.actor('admin');
select public.ppap_mandat_client_modifier(md5('015:share')::uuid,true,'fixture');
select pg_temp.actor('outsider');
select pg_temp.denied($q$select public.ppap_client_dossier(md5('015:share')::uuid)$q$,'42501');
select pg_temp.actor('client');
select pg_temp.verify(public.ppap_client_dossier(md5('015:share')::uuid)->>'sha256'=current_setting('ppap015.sha'),'exact PDF digest');
select pg_temp.denied($q$select public.ppap_client_decider(md5('015:share')::uuid,'interim_approval',null,
  'conditions','actions',null,null)$q$,'23514');
select public.ppap_client_decider(md5('015:share')::uuid,'interim_approval',null,'conditions','actions',null,20);
select public.ppap_client_decider(md5('015:share')::uuid,'approved',null,null,null,null,null);
select pg_temp.verify(jsonb_array_length(public.ppap_client_dossier(md5('015:share')::uuid)->'decisions')=2,'decision history');
select pg_temp.denied($q$select public.ppap_client_decider(md5('015:share')::uuid,'rejected','reason',null,null,null,null)$q$,'23514');
select pg_temp.actor('admin');
select public.ppap_mandat_client_modifier(md5('015:share')::uuid,false,'revoked');
select pg_temp.actor('client');
select pg_temp.denied($q$select public.ppap_client_dossier(md5('015:share')::uuid)$q$,'42501');

rollback;
