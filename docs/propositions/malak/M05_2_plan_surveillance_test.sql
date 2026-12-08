-- Appliquer après les cinq migrations, seed.sql et M05_2_plan_surveillance.sql.
begin;

create function pg_temp.exige(ok boolean, message text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'M05.2: %', message; end if;
end $$;

create function pg_temp.refuse(requete text, code text) returns void language plpgsql as $$
begin
  execute requete;
  raise exception 'M05.2: rejet attendu (%)', code;
exception when others then
  if sqlstate <> code then raise; end if;
end $$;

create function pg_temp.acteur(nom text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', md5(nom)::uuid::text, true),
    set_config('request.jwt.claims', jsonb_build_object('session_id', md5('m052:session:' || nom)::uuid)::text, true);
$$;

insert into auth.users (id, email) values (md5('m052:approbateur')::uuid, 'm052-approbateur@example.invalid');
insert into public.utilisateur (id, nom, email)
values (md5('m052:approbateur')::uuid, 'Approbateur M05.2', 'm052-approbateur@example.invalid');
insert into public.membre_entreprise (utilisateur_id, entreprise_id, type_membre, statut)
values (md5('m052:approbateur')::uuid, md5('demo:entreprise-a')::uuid, 'interne', 'actif');
insert into public.affectation (utilisateur_id, entreprise_id, site_id, projet_id, role_id)
values (md5('m052:approbateur')::uuid, md5('demo:entreprise-a')::uuid, md5('demo:site-a')::uuid, md5('demo:projet-a')::uuid, 'qualite');

insert into auth.sessions (id, user_id, created_at, updated_at)
select md5('m052:session:' || acteur)::uuid, md5(acteur)::uuid, now(), now()
from unnest(array['demo:qualite-a','demo:verification-a','m052:approbateur','demo:operateur-a','demo:suspendu-a']) acteur;
insert into public.poste (id, site_id, code, qr, statut) values
  (md5('m052:poste-b')::uuid, md5('demo:site-b')::uuid, 'P-B', 'M052-B', 'actif'),
  (md5('m052:poste-a2')::uuid, md5('demo:site-a')::uuid, 'P-A2', 'M052-A2', 'actif');

create function pg_temp.projet() returns uuid language sql immutable as $$ select md5('demo:projet-a')::uuid $$;
create function pg_temp.version() returns uuid language sql stable as $$ select current_setting('m052.version')::uuid $$;
create function pg_temp.action(p_etag integer, p_action text, p_input jsonb default '{}')
returns jsonb language sql as $$
  select public.plan_surveillance_action(pg_temp.projet(), pg_temp.version(), p_etag, p_action, p_input)
$$;
create function pg_temp.donnees() returns jsonb language sql stable as $$
  select jsonb_build_object('criteria', 'Tenir la capabilité', 'rows', jsonb_build_array(jsonb_build_object(
    'source', md5('demo:controle')::uuid, 'operation', md5('demo:operation')::uuid,
    'revision', md5('demo:revision')::uuid, 'station', md5('demo:poste')::uuid,
    'instrument', md5('demo:instrument')::uuid, 'sampling', 3, 'reminder', 60,
    'frequency', 'Horaire', 'method', 'Micromètre', 'reaction', 'Isoler le lot')))
$$;

-- Deuxième révision de caractéristique et PFMEA sur élément enfant 4M.
insert into public.revision_caracteristique
  (id, caracteristique_id, projet_id, numero, designation, categorie, nominal, lsl, usl, unite, type, statut)
values (md5('m052:revision-bis')::uuid, md5('demo:caracteristique')::uuid, pg_temp.projet(), 2,
  'Diamètre révisé', 'CC', 12, 11.96, 12.04, 'mm', 'variable', 'approuve');

create function pg_temp.fixture_pfmea(p_nom text, p_revisions integer) returns void language plpgsql as $$
declare
  dossier uuid := md5(p_nom || ':doc')::uuid;
  version uuid := md5(p_nom)::uuid;
  entreprise uuid := md5('demo:entreprise-a')::uuid;
  risque uuid;
  parent uuid;
  enfant uuid;
  fonction uuid;
  mode uuid;
  effet uuid;
  cause uuid;
begin
  insert into public.document (id, projet_id, type, libelle) values (dossier, pg_temp.projet(), 'amdec', p_nom);
  insert into public.version_document (id, document_id, projet_id, numero) values (version, dossier, pg_temp.projet(), 1);
  insert into public.etude_amdec (projet_id, entreprise_id, document_id, type) values (pg_temp.projet(), entreprise, dossier, 'PFMEA');
  insert into public.structure_amdec (version_id, projet_id, operation_id, libelle)
    values (version, pg_temp.projet(), md5('demo:operation')::uuid, 'Tournage') returning id into parent;
  insert into public.structure_amdec (version_id, projet_id, parent_id, element_4m, libelle)
    values (version, pg_temp.projet(), parent, 'machine', 'Outil enfant') returning id into enfant;
  insert into public.fonction (version_id, projet_id, structure_id, libelle, exigence)
    values (version, pg_temp.projet(), enfant, 'Usiner', 'Tolérance') returning id into fonction;
  insert into public.mode_defaillance (version_id, projet_id, entreprise_id, fonction_id, description)
    values (version, pg_temp.projet(), entreprise, fonction, 'Écart') returning id into mode;
  insert into public.effet (version_id, projet_id, entreprise_id, fonction_id, description)
    values (version, pg_temp.projet(), entreprise, fonction, 'Effet') returning id into effet;
  insert into public.cause (version_id, projet_id, entreprise_id, fonction_id, description)
    values (version, pg_temp.projet(), entreprise, fonction, 'Cause') returning id into cause;
  insert into public.risque (version_id, projet_id, entreprise_id, mode_id, effet_id, cause_id, s, o, d, ap, grille_version_id)
    values (version, pg_temp.projet(), entreprise, mode, effet, cause, 7, 3, 3, 'M', md5('demo:grille')::uuid) returning id into risque;
  insert into public.controle_amdec (risque_id, projet_id, entreprise_id, type, description) values
    (risque, pg_temp.projet(), entreprise, 'prevention', 'Changer outil'),
    (risque, pg_temp.projet(), entreprise, 'detection', 'Mesurer diamètre');
  if p_revisions > 0 then
    insert into public.risque_caracteristique values (risque, md5('demo:revision')::uuid, pg_temp.projet());
  end if;
  if p_revisions > 1 then
    insert into public.risque_caracteristique values (risque, md5('m052:revision-bis')::uuid, pg_temp.projet());
  end if;
  update public.version_document set statut = 'verification' where id = version;
  insert into public.approbation (version_id, utilisateur_id, etape, decision, signature) values
    (version, md5('demo:verification-a')::uuid, 'verification', 'accepte', '{"fixture":true}'),
    (version, md5('m052:approbateur')::uuid, 'approbation', 'accepte', '{"fixture":true}');
  update public.version_document set statut = 'approuve' where id = version;
end $$;
select pg_temp.fixture_pfmea('m052:pfmea-complete', 1);
select pg_temp.fixture_pfmea('m052:pfmea-incomplete', 0);
select pg_temp.fixture_pfmea('m052:pfmea-ambigue', 2);

insert into public.instrument (id, site_id, code, type, msa_applicable, etalonnage_applicable) values
  (md5('m052:expiration')::uuid, md5('demo:site-a')::uuid, 'EXP', 'micrometre', false, true),
  (md5('m052:visuel')::uuid, md5('demo:site-a')::uuid, 'VIS', 'visuel', false, false);
insert into public.etalonnage (id, instrument_id, date_effet, echeance, certificat, decision) values
  (md5('m052:etalonnage-expire')::uuid, md5('m052:expiration')::uuid, now() - interval '10 days', now() - interval '1 day',
   'certificats/' || md5('demo:site-a')::uuid || '/' || md5('m052:etalonnage-expire')::uuid || '/certificat.pdf', 'accepte');

set local role anon;
select pg_temp.refuse('select public.plan_surveillance_lire(pg_temp.projet())','42501');
reset role;

set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select pg_temp.refuse($q$select public.plan_surveillance_lire(md5('demo:projet-b')::uuid)$q$,'42501');
select pg_temp.refuse($q$select public.plan_surveillance_lire(md5('demo:projet-c')::uuid)$q$,'42501');
select pg_temp.refuse('select * from coreflow_private.plan_contenu','42501');
select set_config('m052.version', public.plan_surveillance_creer(pg_temp.projet(), md5('m052:plan')::uuid,
  'Plan M05.2', 'safe_launch', '')::text, true);
select pg_temp.exige(public.plan_surveillance_creer(pg_temp.projet(), md5('m052:plan')::uuid,
  'Plan M05.2', 'safe_launch', '') = pg_temp.version(), 'création sans doublon');
select pg_temp.exige((public.plan_surveillance_lire(pg_temp.projet(), md5('demo:version-amdec')::uuid)
  #>> '{sources,0,operation}')::uuid = md5('demo:operation')::uuid, 'opération PFMEA exacte');
select pg_temp.exige(jsonb_array_length(public.plan_surveillance_lire(pg_temp.projet(),
  md5('m052:pfmea-complete')::uuid)->'sources') = 2, 'prévention et détection');
select pg_temp.exige((public.plan_surveillance_lire(pg_temp.projet(), md5('m052:pfmea-complete')::uuid)
  #>> '{sources,0,operation}')::uuid = md5('demo:operation')::uuid, 'opération héritée sur un élément 4M');
select pg_temp.exige(pg_temp.action(0, 'generer', jsonb_build_object('pfmea', md5('m052:pfmea-incomplete')::uuid))
  #>> '{issues,0,issue}' = 'missing_characteristic', 'caractéristique source absente signalée');
select pg_temp.exige(pg_temp.action(0, 'generer', jsonb_build_object('pfmea', md5('m052:pfmea-ambigue')::uuid))
  #>> '{issues,0,issue}' = 'ambiguous_characteristic', 'révisions ambiguës signalées');
select pg_temp.exige(exists (
  select 1
  from jsonb_array_elements(public.plan_surveillance_lire(pg_temp.projet())->'plans') as p(plan)
  cross join lateral jsonb_array_elements(p.plan->'versions') as v(version)
  where v.version->>'id' = pg_temp.version()::text
    and v.version->>'status' = 'brouillon'
    and (v.version->>'etag')::integer = 0
    and v.version->>'pfmea' is null
    and v.version->'rows' = '[]'::jsonb
), 'une PFMEA invalide ne modifie ni les lignes, ni la source, ni le jeton du brouillon');
select pg_temp.exige(pg_temp.action(0, 'generer', jsonb_build_object('pfmea', md5('demo:version-amdec')::uuid)) ? 'id',
  'génération PFMEA');
select pg_temp.refuse($q$select pg_temp.action(0,'generer',jsonb_build_object('pfmea',md5('demo:version-amdec')::uuid))$q$,'40001');
select pg_temp.exige(pg_temp.action(1, 'generer', jsonb_build_object('pfmea', md5('demo:version-amdec')::uuid)) ? 'id',
  'rejeu à jour idempotent');
select pg_temp.refuse($q$select pg_temp.action(1,'soumettre',pg_temp.donnees() #- '{rows,0,frequency}')$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'soumettre',jsonb_set(pg_temp.donnees(),'{criteria}','""'))$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'enregistrer',jsonb_set(pg_temp.donnees(),'{rows,0,station}',to_jsonb(md5('m052:poste-b')::uuid)))$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'enregistrer',jsonb_set(pg_temp.donnees(),'{rows,0,revision}',to_jsonb(md5('m052:inconnue')::uuid)))$q$,'23514');

select pg_temp.acteur('demo:operateur-a');
select pg_temp.exige(not exists (select 1 from public.version_document where id = pg_temp.version()), 'brouillon masqué par RLS');
select pg_temp.exige(jsonb_array_length(public.plan_surveillance_poste(pg_temp.projet(), md5('demo:poste')::uuid)) = 0,
  'contrôle non publié absent du poste');
select pg_temp.refuse($q$select pg_temp.action(1,'soumettre',pg_temp.donnees())$q$,'42501');

select pg_temp.acteur('demo:suspendu-a');
select pg_temp.refuse('select public.plan_surveillance_lire(pg_temp.projet())','42501');
select pg_temp.acteur('demo:qualite-a');
select pg_temp.exige(public.plan_surveillance_qualifier(pg_temp.projet(), md5('demo:instrument')::uuid,
  md5('demo:revision')::uuid)->>'state' = 'qualified', 'MSA et étalonnage dynamiques');
select pg_temp.exige(public.plan_surveillance_qualifier(pg_temp.projet(), md5('m052:expiration')::uuid,
  md5('demo:revision')::uuid, 'MSA non applicable')->>'state' = 'expired', 'expiration visible');
select pg_temp.exige(public.plan_surveillance_qualifier(pg_temp.projet(), md5('m052:visuel')::uuid,
  md5('demo:revision')::uuid)->>'state' = 'missing', 'absence de justification visible');
select pg_temp.exige(public.plan_surveillance_qualifier(pg_temp.projet(), md5('m052:visuel')::uuid,
  md5('demo:revision')::uuid, 'Contrôle visuel autorisé')->>'state' = 'not_applicable', 'non-applicabilité justifiée');
select pg_temp.exige(pg_temp.action(1, 'soumettre', pg_temp.donnees()) ? 'id', 'soumission atomique');
select pg_temp.exige((select count(*) = 1 from public.ligne_controle where version_id = pg_temp.version()), 'projection unique');
select pg_temp.refuse($q$select pg_temp.action(2,'enregistrer',pg_temp.donnees())$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(2,'verifier','{"attested":true}')$q$,'23514');

select pg_temp.acteur('demo:verification-a');
select pg_temp.refuse($q$select pg_temp.action(2,'verifier',null)$q$,'23514');
select pg_temp.exige(pg_temp.action(2,'verifier','{"attested":true}') ? 'id', 'décision du vérificateur');
select pg_temp.refuse($q$select pg_temp.action(2,'approuver','{"attested":true}')$q$,'23514');
select pg_temp.acteur('m052:approbateur');
select pg_temp.exige(pg_temp.action(2,'approuver','{"attested":true}') ? 'id', 'décision d’un troisième acteur');
select pg_temp.exige(pg_temp.action(2,'publier',jsonb_build_object('effective',now())) ? 'id', 'publication effective');
select pg_temp.exige(pg_temp.action(2,'publier',jsonb_build_object('effective',now())) ? 'id', 'rejeu publication');

select pg_temp.acteur('demo:operateur-a');
select pg_temp.exige((public.plan_surveillance_poste(pg_temp.projet(),md5('demo:poste')::uuid) #>> '{0,reminder}')::int = 60,
  'poste autorisé, rappel transmis');
select pg_temp.exige(jsonb_array_length(public.plan_surveillance_poste(pg_temp.projet(),md5('m052:poste-a2')::uuid)) = 0,
  'isolation de la lecture par poste');
select pg_temp.refuse($q$select public.plan_surveillance_poste(pg_temp.projet(),md5('m052:poste-b')::uuid)$q$,'42501');
select pg_temp.refuse('select * from public.plan_publication','42501');
select pg_temp.exige(not exists (select 1 from public.source_controle), 'provenance inaccessible à l’opérateur');

select pg_temp.acteur('demo:qualite-a');
select pg_temp.exige((pg_temp.action(2,'reviser')->>'id')::uuid <> pg_temp.version(), 'nouvelle version distincte');
select pg_temp.refuse($q$select pg_temp.action(2,'reviser')$q$,'23514');
reset role;
select pg_temp.refuse($q$update coreflow_private.plan_contenu set snapshot = snapshot where version_id = pg_temp.version()$q$,'23514');
select pg_temp.exige((select qualification #>> array[md5('demo:controle')::uuid::text,'calibrationId']
  from public.plan_publication where version_id = pg_temp.version()) = md5('demo:etalonnage')::uuid::text,
  'preuve exacte de publication conservée');

insert into public.preuve_ppap (element_id, version_document_id, projet_id) values
  (md5('demo:element-7')::uuid, pg_temp.version(), pg_temp.projet());
select pg_temp.exige((select version_document_id from public.preuve_ppap
  where element_id = md5('demo:element-7')::uuid) = pg_temp.version(), 'PPAP conserve la version publiée exacte');

select coreflow_private.recevoir_operation(md5('m052:sync')::uuid, md5('demo:operateur-a')::uuid,
  pg_temp.projet(), now(), repeat('a',64), '{}');
set local role service_role;
select pg_temp.refuse($q$insert into public.sous_groupe
  (id, configuration_id, projet_id, ligne_id, of_id, date_mesure, effectif_inspecte, operation_sync_id)
  select md5('m052:groupe')::uuid, md5('demo:config')::uuid, pg_temp.projet(), l.id, md5('demo:of')::uuid,
    now() - interval '1 second', 3, md5('m052:sync')::uuid
  from public.ligne_controle l where l.version_id = pg_temp.version()$q$,'23514');
insert into public.sous_groupe
  (id, configuration_id, projet_id, ligne_id, of_id, date_mesure, effectif_inspecte, operation_sync_id)
select md5('m052:groupe')::uuid, md5('demo:config')::uuid, pg_temp.projet(), l.id, md5('demo:of')::uuid,
  now(), 3, md5('m052:sync')::uuid
from public.ligne_controle l where l.version_id = pg_temp.version();
insert into public.qualification_sous_groupe (groupe_id, instrument_id, etalonnage_id, msa_id, decision)
values (md5('m052:groupe')::uuid, md5('demo:instrument')::uuid, md5('demo:etalonnage')::uuid,
  md5('demo:msa')::uuid, 'accepte');
update public.operation_sync set etat = 'accepte', resultat_serveur = jsonb_build_object('groupe_id', md5('m052:groupe')::uuid)
where uuid = md5('m052:sync')::uuid;
set constraints all immediate;
select pg_temp.exige(exists (select 1 from public.sous_groupe where id = md5('m052:groupe')::uuid),
  'le sous-groupe utilise une ligne publiée applicable et conserve ses preuves');
reset role;

rollback;
