-- Appliquer les migrations et seed.sql sur une base locale de recette.
begin;
insert into auth.sessions (id,user_id,created_at,updated_at)
select md5('005:' || acteur)::uuid,md5('demo:' || acteur)::uuid,now(),now()
from (values ('qualite-a'),('operateur-a')) acteurs(acteur);

create function pg_temp.refuse(statement text, expected text) returns void language plpgsql as $$
begin
  execute statement;
  raise exception 'Refus attendu (%)', expected;
exception when others then
  if sqlstate <> expected then raise; end if;
end $$;

set local role anon;
select pg_temp.refuse(
  $q$select public.amdec_creer_etude(md5('demo:projet-a')::uuid,'DFMEA','Essai','Périmètre')$q$, '42501');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub', md5('demo:operateur-a')::uuid::text, true);
select set_config('request.jwt.claims', jsonb_build_object('session_id',md5('005:operateur-a')::uuid)::text,true);
select pg_temp.refuse(
  $q$select public.amdec_creer_etude(md5('demo:projet-a')::uuid,'DFMEA','Essai','Périmètre')$q$, '42501');

select set_config('request.jwt.claim.sub', md5('demo:qualite-a')::uuid::text, true);
select set_config('request.jwt.claims', jsonb_build_object('session_id',md5('005:qualite-a')::uuid)::text,true);
select pg_temp.refuse(
  $q$select public.amdec_creer_etude(md5('demo:projet-b')::uuid,'DFMEA','Essai','Périmètre')$q$, '42501');
select pg_temp.refuse(
  $q$select public.amdec_creer_etude(md5('demo:projet-a')::uuid,'PFMEA','Essai','Périmètre')$q$, '22023');
select public.amdec_creer_etude(md5('demo:projet-a')::uuid,'DFMEA','Essai 005','Périmètre 005');
reset role;

do $$
begin
  if not exists (
    select 1 from public.etude_amdec e
    join public.document d on d.id=e.document_id
    join public.version_document v on v.document_id=d.id
    join public.audit_log a on a.objet=e.id::text and a.action='amdec.creation'
    where d.libelle='Essai 005' and v.numero=1 and v.statut='brouillon'
      and v.instantane->>'perimetre'='Périmètre 005'
      and a.utilisateur_id=md5('demo:qualite-a')::uuid
  ) then raise exception 'Étude, version ou audit manquant'; end if;
end $$;

update public.utilisateur set statut='suspendu' where id=md5('demo:qualite-a')::uuid;
set local role authenticated;
select pg_temp.refuse(
  $q$select public.amdec_creer_etude(md5('demo:projet-a')::uuid,'DFMEA','Essai','Périmètre')$q$, '42501');
rollback;
