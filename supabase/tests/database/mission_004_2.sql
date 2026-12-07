-- Exécuter sur une base de recette locale avec seed.sql, après les cinq migrations.
begin;
create function pg_temp.exige(test boolean, libelle text) returns void language plpgsql as $$
begin
  if test is distinct from true then raise exception 'Échec : %',libelle; end if;
end $$;
create function pg_temp.refuse(requete text, attendu text) returns void language plpgsql as $$
begin
  begin
    execute requete;
  exception when others then
    if sqlstate=attendu then return; end if;
    raise;
  end;
  raise exception 'Refus % attendu : %',attendu,requete;
end $$;

insert into auth.sessions (id,user_id,created_at,updated_at) values
  (md5('0042:admin')::uuid,md5('demo:admin-a')::uuid,now(),now()),
  (md5('0042:operateur')::uuid,md5('demo:operateur-a')::uuid,now(),now()),
  (md5('0042:tiers')::uuid,md5('demo:qualite-b')::uuid,now(),now()),
  (md5('0042:verif')::uuid,md5('demo:verification-a')::uuid,now(),now());
insert into auth.users (id,email,email_confirmed_at)
values (md5('0042:invitation')::uuid,'invitation-0042@example.invalid',null);
insert into public.site (id,entreprise_id,code,nom)
values (md5('0042:site')::uuid,md5('demo:entreprise-a')::uuid,'EXT','Site sans droit administrateur');
insert into public.affectation (utilisateur_id,entreprise_id,site_id,role_id)
values (md5('demo:verification-a')::uuid,md5('demo:entreprise-a')::uuid,md5('0042:site')::uuid,'qualite');
-- Un administrateur affecté à un projet ne peut pas administrer le site entier.
insert into public.affectation (utilisateur_id,entreprise_id,site_id,projet_id,role_id)
values (md5('demo:verification-a')::uuid,md5('demo:entreprise-a')::uuid,md5('demo:site-a')::uuid,md5('demo:projet-a')::uuid,'admin');

set local role anon;
select pg_temp.refuse('select public.contexte_nexqual()', '42501');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub',md5('demo:operateur-a')::uuid::text,true);
select set_config('request.jwt.claims',jsonb_build_object('session_id',md5('0042:operateur')::uuid)::text,true);
select pg_temp.exige(jsonb_array_length(public.contexte_nexqual())=1,'opérateur limité à son projet');
select pg_temp.exige(public.contexte_nexqual()->0->'droits' ? 'spc:C','droit opérationnel récupéré');
select pg_temp.refuse('select public.admin_annuaire(md5(''demo:site-a'')::uuid)', '42501');
select pg_temp.refuse('select public.admin_autoriser_invitation(md5(''demo:site-a'')::uuid)', '42501');
select pg_temp.refuse($q$select public.admin_modifier_affectation(md5('demo:site-a')::uuid,auth.uid(),'admin',null,true)$q$,'42501');
select pg_temp.refuse($q$select public.admin_enregistrer_invitation(md5('demo:site-a')::uuid,
  'invitation-0042@example.invalid','interne',auth.uid(),md5('0042:operateur')::uuid)$q$,'42501');
select pg_temp.refuse('update public.utilisateur set statut=''actif''', '42501');

select set_config('request.jwt.claim.sub',md5('demo:verification-a')::uuid::text,true);
select set_config('request.jwt.claims',jsonb_build_object('session_id',md5('0042:verif')::uuid)::text,true);
select pg_temp.refuse('select public.admin_annuaire(md5(''demo:site-a'')::uuid)', '42501');

select set_config('request.jwt.claim.sub',md5('demo:admin-a')::uuid::text,true);
select set_config('request.jwt.claims',jsonb_build_object('session_id',md5('0042:admin')::uuid)::text,true);
select pg_temp.exige(public.admin_autoriser_invitation(md5('demo:site-a')::uuid),'administrateur peut inviter sur son site');
select pg_temp.exige((select count(*)=0 from jsonb_array_elements(public.admin_annuaire(md5('demo:site-a')::uuid)->'membres') m
  where m->>'id'=md5('demo:qualite-b')::uuid::text),'annuaire isolé de Rif');
select pg_temp.refuse('select public.admin_annuaire(md5(''demo:site-b'')::uuid)', '42501');
select pg_temp.refuse('select public.admin_annuaire(md5(''0042:site'')::uuid)', '42501');
select pg_temp.refuse($q$select public.admin_modifier_affectation(md5('demo:site-a')::uuid,auth.uid(),'qualite',null,true)$q$,'42501');
select pg_temp.refuse($q$select public.admin_modifier_affectation(md5('demo:site-a')::uuid,md5('demo:operateur-a')::uuid,
  'qualite',md5('demo:projet-b')::uuid,true)$q$,'42501');
select pg_temp.refuse($q$select public.admin_modifier_affectation(md5('demo:site-a')::uuid,md5('demo:qualite-b')::uuid,
  'admin',null,true)$q$,'42501');
select pg_temp.refuse($q$select public.admin_modifier_membre(md5('demo:site-a')::uuid,md5('demo:verification-a')::uuid,'suspendu')$q$,'42501');
reset role;

set local role service_role;
select pg_temp.refuse($q$select public.admin_enregistrer_invitation(md5('demo:site-a')::uuid,
  'invitation-0042@example.invalid','externe',md5('demo:admin-a')::uuid,md5('0042:operateur')::uuid)$q$,'42501');
select public.admin_enregistrer_invitation(md5('demo:site-a')::uuid,'invitation-0042@example.invalid','externe',
  md5('demo:admin-a')::uuid,md5('0042:admin')::uuid);
select public.admin_enregistrer_invitation(md5('demo:site-a')::uuid,'invitation-0042@example.invalid','externe',
  md5('demo:admin-a')::uuid,md5('0042:admin')::uuid);
reset role;
select pg_temp.exige((select count(*)=1 from public.membre_entreprise where utilisateur_id=md5('0042:invitation')::uuid
  and statut='invite'),'invitation idempotente et non active');

set local role authenticated;
select set_config('request.jwt.claim.sub',md5('demo:admin-a')::uuid::text,true);
select set_config('request.jwt.claims',jsonb_build_object('session_id',md5('0042:admin')::uuid)::text,true);
select pg_temp.refuse($q$select public.admin_modifier_membre(md5('demo:site-a')::uuid,
  md5('0042:invitation')::uuid,'actif')$q$,'23514');
select pg_temp.refuse($q$select public.admin_modifier_affectation(md5('demo:site-a')::uuid,md5('0042:invitation')::uuid,
  'auditeur',md5('demo:projet-a')::uuid,true)$q$,'23514');
reset role;
update auth.users set email_confirmed_at=now() where id=md5('0042:invitation')::uuid;

set local role authenticated;
select public.admin_modifier_membre(md5('demo:site-a')::uuid,md5('0042:invitation')::uuid,'actif');
select pg_temp.refuse($q$select public.admin_modifier_affectation(md5('demo:site-a')::uuid,md5('0042:invitation')::uuid,
  'admin',null,true)$q$,'42501');
select pg_temp.refuse($q$select public.admin_modifier_affectation(md5('demo:site-a')::uuid,md5('0042:invitation')::uuid,
  'auditeur',null,true)$q$,'42501');
select public.admin_modifier_affectation(md5('demo:site-a')::uuid,md5('0042:invitation')::uuid,
  'auditeur',md5('demo:projet-a')::uuid,true);
select public.admin_modifier_affectation(md5('demo:site-a')::uuid,md5('0042:invitation')::uuid,
  'auditeur',md5('demo:projet-a')::uuid,true);
select pg_temp.exige((select count(*)=1 from public.affectation where utilisateur_id=md5('0042:invitation')::uuid),
  'attribution idempotente au même périmètre');
select public.admin_modifier_affectation(md5('demo:site-a')::uuid,md5('0042:invitation')::uuid,
  'auditeur',md5('demo:projet-a')::uuid,false);
select public.admin_modifier_membre(md5('demo:site-a')::uuid,md5('demo:operateur-a')::uuid,'suspendu');

select set_config('request.jwt.claim.sub',md5('demo:operateur-a')::uuid::text,true);
select set_config('request.jwt.claims',jsonb_build_object('session_id',md5('0042:operateur')::uuid)::text,true);
select pg_temp.exige(jsonb_array_length(public.contexte_nexqual())=0,'session existante sans contexte après suspension');
select pg_temp.exige((select count(*)=0 from public.projet),'RLS coupe l’accès immédiatement');
reset role;
select pg_temp.exige((select statut='actif' from public.utilisateur where id=md5('demo:operateur-a')::uuid),
  'suspension limitée à l’appartenance');
rollback;
