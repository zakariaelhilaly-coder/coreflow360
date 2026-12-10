begin;

create function pg_temp.exige(condition boolean, message text) returns void language plpgsql as $$
begin
  if condition is distinct from true then raise exception '%', message; end if;
end $$;

create function pg_temp.refuse(requete text, code text, motif text default null) returns void language plpgsql as $$
begin
  execute requete;
  raise exception 'Requête acceptée à tort';
exception when others then
  if sqlstate <> code or (motif is not null and sqlerrm <> motif) then raise; end if;
end $$;

create function pg_temp.acteur(nom text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', md5('demo:' || nom)::uuid::text, true),
    set_config('request.jwt.claims', jsonb_build_object('session_id', md5('m062:' || nom)::uuid)::text, true)
$$;

insert into auth.sessions (id, user_id, created_at, updated_at)
select md5('m062:' || nom)::uuid, md5('demo:' || nom)::uuid, now(), now()
from unnest(array['qualite-a','operateur-a','suspendu-a','qualite-b']) nom;
-- L'acteur suspendu possède le rôle de création pour isoler le contrôle de l'appartenance.
update public.membre_entreprise set statut = 'actif' where utilisateur_id = md5('demo:suspendu-a')::uuid;
update public.affectation set role_id = 'qualite' where utilisateur_id = md5('demo:suspendu-a')::uuid;
update public.membre_entreprise set statut = 'suspendu' where utilisateur_id = md5('demo:suspendu-a')::uuid;
insert into public.site (id, entreprise_id, code, nom)
select md5('m062:site')::uuid, entreprise_id, 'M062', 'Autre site' from public.projet where id = md5('demo:projet-a')::uuid;
insert into public.projet (id, entreprise_id, site_id, produit_id, client, statut)
select md5('m062:projet-autre-site')::uuid, entreprise_id, md5('m062:site')::uuid, produit_id, 'Autre site', 'actif'
from public.projet where id = md5('demo:projet-a')::uuid;

set local role anon;
select pg_temp.refuse($q$select public.ppap_creer(null,null,'REF',3)$q$, '42501');
reset role;
set local role authenticated;
select pg_temp.refuse($q$select public.ppap_creer(null,null,'REF',3)$q$, '42501', 'ppap_access');
select pg_temp.acteur('operateur-a');
select pg_temp.refuse($q$select public.ppap_creer(md5('demo:projet-a')::uuid,gen_random_uuid(),'REF',3)$q$, '42501', 'ppap_access');
select pg_temp.acteur('suspendu-a');
select pg_temp.refuse($q$select public.ppap_creer(md5('demo:projet-a')::uuid,gen_random_uuid(),'REF',3)$q$, '42501', 'ppap_access');
select pg_temp.acteur('qualite-a');

select pg_temp.exige((select array_agg(id) = array[md5('demo:projet-a')::uuid] and bool_and(peut_creer)
  from public.ppap_projets(md5('demo:entreprise-a')::uuid, md5('demo:site-a')::uuid)),
  'La projection doit exclure le projet voisin');
select pg_temp.exige(not exists (select 1 from public.ppap_projets(md5('demo:entreprise-a')::uuid, md5('m062:site')::uuid)), 'Fuite de projet autre site');
select pg_temp.refuse(format('select public.ppap_creer(%L,gen_random_uuid(),%L,3)', md5(projet)::uuid, 'REF'), '42501', 'ppap_access')
from unnest(array['demo:projet-b','demo:projet-c','m062:projet-autre-site']) projet;
select pg_temp.refuse(format('select public.ppap_creer(md5(''demo:projet-a'')::uuid,gen_random_uuid(),''REF'',%L)', niveau), '23514', 'ppap_invalid')
from unnest(array[0,6,null]::integer[]) niveau;
select pg_temp.refuse($q$select public.ppap_creer(md5('demo:projet-a')::uuid,gen_random_uuid(),'  ',3)$q$, '23514', 'ppap_invalid');

select set_config('m062.resultat',
  public.ppap_creer(md5('demo:projet-a')::uuid, md5('m062:demande')::uuid, '  M062-REF  ', 3, '  Recette  ')::text, true);
select pg_temp.exige(public.ppap_creer(md5('demo:projet-a')::uuid, md5('m062:demande')::uuid, 'M062-REF', 3, 'Recette')
  = current_setting('m062.resultat')::jsonb, 'Le rejeu doit retourner les mêmes identifiants');
select pg_temp.refuse($q$select public.ppap_creer(md5('demo:projet-a')::uuid,md5('m062:demande')::uuid,'M062-REF',4,'Recette')$q$,
  '40001', 'ppap_request_conflict');
select pg_temp.exige((select count(*) = 1 and bool_and(d.niveau = 3 and d.statut = 'brouillon' and v.statut = 'brouillon' and v.numero = 1)
  from public.dossier_ppap d join public.version_document v on v.document_id = d.document_id
  join public.document doc on doc.id = d.document_id
  where doc.libelle = 'M062-REF' and d.id::text = current_setting('m062.resultat')::jsonb->>'dossier'
    and v.id::text = current_setting('m062.resultat')::jsonb->>'version'), 'Dossier versionné absent ou dupliqué');
select pg_temp.exige((select count(*) = 1 from public.document where libelle = 'M062-REF'), 'Le rejeu a créé un autre document');
select pg_temp.exige((select array_agg(numero::integer order by numero) = array(select generate_series(1,18))
  and bool_and(statut = 'applicabilite_a_definir') from public.element_ppap
  where version_id::text = current_setting('m062.resultat')::jsonb->>'version'), 'Catalogue incomplet ou statut incorrect');
select pg_temp.exige(not exists (select 1 from public.preuve_ppap p join public.element_ppap e on e.id = p.element_id
  where e.version_id::text = current_setting('m062.resultat')::jsonb->>'version'), 'Une preuve a été créée');
select pg_temp.acteur('qualite-b');
select pg_temp.exige(not exists (select 1 from public.dossier_ppap
  where id::text = current_setting('m062.resultat')::jsonb->>'dossier'), 'Fuite du dossier interentreprise');

reset role;
select pg_temp.exige((select count(*) = 1 from public.audit_log where action = 'ppap.creation' and motif = 'Recette'
  and objet = current_setting('m062.resultat')::jsonb->>'dossier'), 'Audit de création absent ou dupliqué');
select pg_temp.refuse($q$update public.version_document set statut = 'verification'
  where id::text = current_setting('m062.resultat')::jsonb->>'version'$q$, '23514', 'ppap_requirements_pending');

create function pg_temp.echec_audit() returns trigger language plpgsql as $$
begin
  if new.action = 'ppap.creation' and new.motif = 'M062-ECHEC' then raise exception 'm062_rollback'; end if;
  return new;
end $$;
create trigger m062_echec_audit before insert on public.audit_log for each row execute function pg_temp.echec_audit();

set local role authenticated;
select pg_temp.acteur('qualite-a');
select pg_temp.refuse($q$select public.ppap_creer(md5('demo:projet-a')::uuid,md5('m062:rollback')::uuid,'M062-ROLLBACK',5,'M062-ECHEC')$q$,
  'P0001', 'm062_rollback');
reset role;
select pg_temp.exige(not exists (select 1 from public.document where libelle = 'M062-ROLLBACK')
  and not exists (select 1 from coreflow_private.ppap_creation where demande = md5('m062:rollback')::uuid)
  and not exists (select 1 from public.audit_log where action = 'ppap.creation' and motif = 'M062-ECHEC'),
  'Une écriture a survécu à l’échec tardif');

-- Simule des décisions d'applicabilité saisies dans un futur lot, sans produire de preuves.
update public.element_ppap set statut = 'a_fournir' where version_id::text = current_setting('m062.resultat')::jsonb->>'version';
update public.version_document set statut = 'verification' where id::text = current_setting('m062.resultat')::jsonb->>'version';
select pg_temp.refuse($q$update public.element_ppap set applicabilite = false
  where version_id::text = current_setting('m062.resultat')::jsonb->>'version'$q$, '23514');

rollback;
