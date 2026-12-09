-- Jouer sur une base jetable après les migrations jusqu'au Plan 20261210000500 et le seed.
begin;

create function pg_temp.exige(ok boolean, message text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'M05.2: %', message; end if;
end $$;

create function pg_temp.refuse(requete text, code text, motif text default null) returns void language plpgsql as $$
begin
  execute requete;
  raise exception 'M05.2: rejet attendu (%)', code;
exception when others then
  if sqlstate <> code or (motif is not null and sqlerrm <> motif) then raise; end if;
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
    'frequency', 'Horaire', 'method', 'Micromètre', 'msaDomain', 'Axe production', 'reaction', 'Isoler le lot')))
$$;

-- Deuxième révision de caractéristique et PFMEA sur élément enfant 4M.
insert into public.revision_caracteristique
  (id, caracteristique_id, projet_id, numero, designation, categorie, nominal, lsl, usl, unite, type, statut)
values (md5('m052:revision-bis')::uuid, md5('demo:caracteristique')::uuid, pg_temp.projet(), 2,
  'Diamètre révisé', 'CC', 12, 11.96, 12.04, 'mm', 'variable', 'approuve');
insert into public.caracteristique(id, projet_id, reference)
  values (md5('m052:caracteristique-tiers')::uuid, md5('demo:projet-c')::uuid, 'CC-TIERS');
insert into public.revision_caracteristique(id, caracteristique_id, projet_id, numero, designation, type, statut)
  values (md5('m052:revision-tiers')::uuid, md5('m052:caracteristique-tiers')::uuid, md5('demo:projet-c')::uuid,
    1, 'Diamètre tiers', 'variable', 'approuve');

create function pg_temp.fixture_pfmea(p_nom text, p_revisions integer, p_parent text default null) returns void language plpgsql as $$
declare
  dossier uuid := md5(coalesce(p_parent, p_nom) || ':doc')::uuid;
  version uuid := md5(p_nom)::uuid;
  entreprise uuid := md5('demo:entreprise-a')::uuid;
  risque uuid := coreflow_private.amdec_id(version, 'risque-stable');
  parent uuid;
  enfant uuid;
  fonction uuid;
  mode uuid;
  effet uuid;
  cause uuid;
begin
  if p_parent is null then
    insert into public.document (id, projet_id, type, libelle) values (dossier, pg_temp.projet(), 'amdec', p_nom);
    insert into public.etude_amdec (projet_id, entreprise_id, document_id, type) values (pg_temp.projet(), entreprise, dossier, 'PFMEA');
  end if;
  insert into public.version_document (id, document_id, projet_id, numero, instantane)
    values (version, dossier, pg_temp.projet(), case when p_parent is null then 1 else 2 end,
      '{"amdec":{"risks":[{"id":"risque-stable","fn":"fonction-stable"}]}}');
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
  insert into public.risque (id, version_id, projet_id, entreprise_id, mode_id, effet_id, cause_id, s, o, d, ap, grille_version_id)
    values (risque, version, pg_temp.projet(), entreprise, mode, effet, cause, 7, 3, 3, 'M', md5('demo:grille')::uuid);
  insert into public.controle_amdec (risque_id, projet_id, entreprise_id, type, description) values
    (risque, pg_temp.projet(), entreprise, 'prevention', 'Changer outil'),
    (risque, pg_temp.projet(), entreprise, 'detection', case when p_parent is null then 'Mesurer diamètre' else 'Mesurer à deux points' end);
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
select pg_temp.fixture_pfmea('m052:pfmea-complete-v2', 1, 'm052:pfmea-complete');
select pg_temp.fixture_pfmea('m052:pfmea-incomplete', 0);
select pg_temp.fixture_pfmea('m052:pfmea-ambigue', 2);

insert into public.instrument (id, site_id, code, type) values
  (md5('m052:instrument-tiers')::uuid, md5('demo:site-b')::uuid, 'TIERS', 'micrometre');

-- Études approuvées sur des données jetables, lues par le véritable résolveur MSA.
create function pg_temp.preuve_msa(nom text, domaine text, effet timestamptz, decision text)
returns void language plpgsql as $$
declare dossier uuid := md5('m052:msa-doc:' || nom)::uuid;
declare version uuid := md5('m052:msa-version:' || nom)::uuid;
begin
  insert into public.document(id,projet_id,type,libelle) values(dossier,pg_temp.projet(),'msa','Recette M05.8B ' || nom);
  insert into public.version_document(id,document_id,projet_id,numero) values(version,dossier,pg_temp.projet(),1);
  insert into public.etude_msa(id,instrument_id,site_id,projet_id,revision_caracteristique_id,version_id,methode,
    decision,date_effet,echeance,methode_mesure,domaine_validite,restrictions)
  values (md5('m052:etude:' || nom)::uuid,md5('demo:instrument')::uuid,md5('demo:site-a')::uuid,pg_temp.projet(),
    md5('demo:revision')::uuid,version,'anova',decision,effet,now() + interval '2 hours','Micromètre',domaine,
    case when decision='conditionnel' then 'Contrôle supplémentaire' end);
  update public.version_document set statut='verification' where id=version;
  insert into public.approbation(version_id,utilisateur_id,etape,decision,signature) values
    (version,md5('demo:verification-a')::uuid,'verification','accepte','{"fixture":true}'),
    (version,md5('m052:approbateur')::uuid,'approbation','accepte','{"fixture":true}');
  update public.version_document set statut='approuve' where id=version;
end $$;

update public.instrument set statut_operationnel='disponible' where id=md5('demo:instrument')::uuid;
select pg_temp.preuve_msa('prod-initiale','Axe production',now()-interval '1 day','accepte');
select pg_temp.preuve_msa('rev','Axe révisé',now()-interval '1 day','accepte');
select pg_temp.preuve_msa('refus','Axe refusé',now()-interval '1 day','refuse');

set local role anon;
select pg_temp.refuse('select public.plan_surveillance_lire(pg_temp.projet())','42501');
reset role;

set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select pg_temp.refuse($q$select public.plan_surveillance_lire(md5('demo:projet-b')::uuid)$q$,'42501');
select pg_temp.refuse($q$select public.plan_surveillance_lire(md5('demo:projet-c')::uuid)$q$,'42501');
select pg_temp.refuse('select * from coreflow_private.plan_contenu','42501');
select public.plan_surveillance_creer(pg_temp.projet(), md5('m052:type:' || type)::uuid,
  'Recette type ' || type, type, '')
from unnest(array['prototype','pre_lancement','production','safe_launch']) type;
select pg_temp.exige((select count(distinct item->>'type') = 4
  from jsonb_array_elements(public.plan_surveillance_lire(pg_temp.projet())->'plans') item
  where item->>'label' like 'Recette type %'), 'quatre types du CDC relus sous le droit Plan');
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
select pg_temp.refuse($q$select pg_temp.action(1,'enregistrer',jsonb_set(pg_temp.donnees(),'{rows,0,revision}',
  to_jsonb(md5('m052:revision-tiers')::uuid)))$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'enregistrer',jsonb_set(pg_temp.donnees(),'{rows,0,sampling}','0'))$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'enregistrer',jsonb_set(pg_temp.donnees(),'{rows,0,sampling}','1000000000'))$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'enregistrer',jsonb_set(pg_temp.donnees(),'{rows,0,reminder}','1000000'))$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'enregistrer',jsonb_set(pg_temp.donnees(),'{rows,0,method}','{}'))$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'enregistrer',jsonb_set(pg_temp.donnees(),'{rows,0,msaDomain}','42'))$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'soumettre',pg_temp.donnees() #- '{rows,0,msaDomain}')$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'soumettre',jsonb_set(pg_temp.donnees(),'{rows,0,msaDomain}','"   "'))$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'enregistrer',jsonb_set(pg_temp.donnees(),'{rows,0,instrument}','"bad-id"'))$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(1,'soumettre',jsonb_set(pg_temp.donnees(),'{rows,0,instrument}','null'))$q$,'23514');

select pg_temp.acteur('demo:operateur-a');
select pg_temp.exige(not exists (select 1 from public.version_document where id = pg_temp.version()), 'brouillon masqué par RLS');
select pg_temp.exige(jsonb_array_length(public.plan_surveillance_poste(pg_temp.projet(), md5('demo:poste')::uuid)) = 0,
  'contrôle non publié absent du poste');
select pg_temp.refuse($q$select pg_temp.action(1,'soumettre',pg_temp.donnees())$q$,'42501');
select pg_temp.refuse($q$select public.plan_surveillance_qualifier(pg_temp.projet(), md5('demo:instrument')::uuid,
  md5('demo:revision')::uuid, 'Micromètre', 'Axe production')$q$,'42501');
select pg_temp.refuse($q$select coreflow_private.msa_qualification_plan(md5('demo:instrument')::uuid,pg_temp.projet(),
  md5('demo:revision')::uuid,'Micromètre','Axe production',now())$q$,'42501');
select pg_temp.refuse($q$select public.msa_qualification(md5('demo:instrument')::uuid,pg_temp.projet(),
  md5('demo:revision')::uuid,'Micromètre','Axe production',now())$q$,'42501');

select pg_temp.acteur('demo:suspendu-a');
select pg_temp.refuse('select public.plan_surveillance_lire(pg_temp.projet())','42501');
select pg_temp.acteur('demo:qualite-a');
select pg_temp.exige((select preuve->>'state' = 'qualified'
  and preuve->>'instrumentId' = md5('demo:instrument')::uuid::text
  and preuve->>'revisionId' = md5('demo:revision')::uuid::text
  and preuve->>'measurementMethod' = 'Micromètre' and preuve->>'msaDomain' = 'Axe production'
  and (preuve->>'checkedAt')::timestamptz = now()
  and preuve->>'msaId' = md5('m052:etude:prod-initiale')::uuid::text
  from public.plan_surveillance_qualifier(pg_temp.projet(), md5('demo:instrument')::uuid,
    md5('demo:revision')::uuid, 'Micromètre', '  Axe production  ', now()) preuve),
  'contexte qualifié complet et preuve exacte');
select pg_temp.exige(public.plan_surveillance_qualifier(pg_temp.projet(), md5('demo:instrument')::uuid,
  md5('demo:revision')::uuid, 'Micromètre', 'Axe production', now() + interval '2 hours')->>'state' = 'expired',
  'transmission de la date à la borne d’expiration');
select pg_temp.exige(public.plan_surveillance_qualifier(pg_temp.projet(), md5('demo:instrument')::uuid,
  md5('m052:revision-bis')::uuid, 'Micromètre', 'Axe production')->>'state' = 'missing', 'révision exacte transmise');
select pg_temp.exige(public.plan_surveillance_qualifier(pg_temp.projet(), md5('demo:instrument')::uuid,
  md5('demo:revision')::uuid, 'Micromètre', 'Autre domaine')->>'state' = 'missing', 'absence de preuve pour un autre domaine');
select pg_temp.exige(public.plan_surveillance_qualifier(pg_temp.projet(), md5('demo:instrument')::uuid,
  md5('demo:revision')::uuid, 'Pied à coulisse', 'Axe production')->>'state' = 'missing', 'absence de preuve pour une autre méthode');
select pg_temp.exige(public.plan_surveillance_qualifier(pg_temp.projet(), md5('demo:instrument')::uuid,
  md5('demo:revision')::uuid, 'Micromètre', 'Axe refusé')->>'state' = 'rejected', 'décision MSA refusée');
select pg_temp.refuse($q$select public.plan_surveillance_qualifier(pg_temp.projet(), md5('m052:instrument-tiers')::uuid,
  md5('demo:revision')::uuid, 'Micromètre', 'Axe production')$q$,'42501');
select pg_temp.refuse($q$select public.plan_surveillance_qualifier(pg_temp.projet(), md5('demo:instrument')::uuid,
  md5('m052:revision-tiers')::uuid, 'Micromètre', 'Axe production')$q$,'42501');
select pg_temp.refuse($q$select public.plan_surveillance_qualifier(pg_temp.projet(), md5('demo:instrument')::uuid,
  md5('demo:revision')::uuid, 'Micromètre', 'Axe production', 'infinity')$q$,'23514');
select pg_temp.exige(pg_temp.action(1, 'soumettre', pg_temp.donnees()) ? 'id', 'soumission atomique');
select pg_temp.exige((select count(*) = 1 from public.ligne_controle where version_id = pg_temp.version()), 'projection unique');
select pg_temp.refuse($q$select pg_temp.action(2,'enregistrer',pg_temp.donnees())$q$,'23514');
select pg_temp.refuse($q$select pg_temp.action(2,'verifier','{"attested":true}')$q$,'23514');

select pg_temp.acteur('demo:verification-a');
select pg_temp.refuse($q$select pg_temp.action(2,'verifier',null)$q$,'23514');
reset role;
select pg_temp.preuve_msa('cond-verification','Axe production',now()-interval '6 seconds','conditionnel');
set local role authenticated;
select pg_temp.refuse($q$select pg_temp.action(2,'verifier','{"attested":true}')$q$,'23514','plan_unqualified');
reset role;
select pg_temp.preuve_msa('prod-verifiee','Axe production',now()-interval '5 seconds','accepte');
set local role authenticated;
select pg_temp.exige(pg_temp.action(2,'verifier','{"attested":true,"actor":"faux"}') ? 'id', 'décision du vérificateur');
select pg_temp.refuse($q$select pg_temp.action(2,'approuver','{"attested":true}')$q$,'23514');
select pg_temp.acteur('m052:approbateur');
reset role;
select pg_temp.preuve_msa('cond-approbation','Axe production',now()-interval '4 seconds','conditionnel');
set local role authenticated;
select pg_temp.refuse($q$select pg_temp.action(2,'approuver','{"attested":true}')$q$,'23514','plan_unqualified');
reset role;
select pg_temp.preuve_msa('prod-approuvee','Axe production',now()-interval '3 seconds','accepte');
set local role authenticated;
select pg_temp.exige(pg_temp.action(2,'approuver','{"attested":true}') ? 'id', 'décision d’un troisième acteur');
reset role;
select pg_temp.preuve_msa('cond-publication','Axe production',now()-interval '2 seconds','conditionnel');
set local role authenticated;
select pg_temp.refuse($q$select pg_temp.action(2,'publier',jsonb_build_object('effective',now()))$q$,'23514','plan_unqualified');
reset role;
select pg_temp.preuve_msa('prod-publiee','Axe production',now()-interval '1 second','accepte');
set local role authenticated;
select pg_temp.exige(pg_temp.action(2,'publier',jsonb_build_object('effective',now())) ? 'id', 'publication effective');
select pg_temp.exige(pg_temp.action(2,'publier',jsonb_build_object('effective',now())) ? 'id', 'rejeu publication');

select pg_temp.acteur('demo:operateur-a');
select pg_temp.exige((public.plan_surveillance_poste(pg_temp.projet(),md5('demo:poste')::uuid)->0->>'qualification') = 'qualified'
  and not ((public.plan_surveillance_poste(pg_temp.projet(),md5('demo:poste')::uuid)->0)
    ?| array['msaDomain','study','msaId','restrictions','exemption','calibrationId','reason']),
  'projection minimale sous droits Plan sans références MSA privées');
select pg_temp.exige((public.plan_surveillance_poste(pg_temp.projet(),md5('demo:poste')::uuid) #>> '{0,reminder}')::int = 60,
  'poste autorisé, rappel transmis');
select pg_temp.exige(jsonb_array_length(public.plan_surveillance_poste(pg_temp.projet(),md5('m052:poste-a2')::uuid)) = 0,
  'isolation de la lecture par poste');
select pg_temp.refuse($q$select public.plan_surveillance_poste(pg_temp.projet(),md5('m052:poste-b')::uuid)$q$,'42501');
select pg_temp.refuse('select * from public.plan_publication','42501');
select pg_temp.exige(not exists (select 1 from public.source_controle), 'provenance inaccessible à l’opérateur');

select pg_temp.acteur('demo:qualite-a');
select set_config('m052.next', pg_temp.action(2,'reviser')->>'id', true);
select pg_temp.exige(current_setting('m052.next')::uuid <> pg_temp.version(), 'nouvelle version distincte');
select pg_temp.refuse($q$select pg_temp.action(2,'reviser')$q$,'23514');
select pg_temp.exige(public.plan_surveillance_action(pg_temp.projet(),current_setting('m052.next')::uuid,0,'soumettre',
  jsonb_set(jsonb_set(pg_temp.donnees(),'{rows,0,msaDomain}','"  Axe révisé  "'),
    '{rows,0,station}',to_jsonb(md5('m052:poste-a2')::uuid))) ? 'id',
  'soumission de la révision');
select pg_temp.acteur('demo:verification-a');
select pg_temp.refuse($q$select public.plan_surveillance_action(pg_temp.projet(),current_setting('m052.next')::uuid,1,'refuser',
  '{"attested":true,"step":"verification"}')$q$,'23514');
select public.plan_surveillance_action(pg_temp.projet(),current_setting('m052.next')::uuid,1,'verifier','{"attested":true}');
select pg_temp.acteur('m052:approbateur');
select public.plan_surveillance_action(pg_temp.projet(),current_setting('m052.next')::uuid,1,'approuver','{"attested":true}');
select pg_temp.refuse($q$select public.plan_surveillance_action(pg_temp.projet(),current_setting('m052.next')::uuid,1,'publier',
  jsonb_build_object('effective',now()))$q$,'23514');
select pg_temp.refuse($q$select public.plan_surveillance_action(pg_temp.projet(),current_setting('m052.next')::uuid,1,'publier',
  jsonb_build_object('effective',now() + interval '2 hours'))$q$,'23514','plan_unqualified');
select public.plan_surveillance_action(pg_temp.projet(),current_setting('m052.next')::uuid,1,'publier',
  jsonb_build_object('effective',now() + interval '1 hour'));
select pg_temp.acteur('demo:operateur-a');
select pg_temp.exige((public.plan_surveillance_poste(pg_temp.projet(),md5('demo:poste')::uuid)->0->>'id')::uuid = pg_temp.version(),
  'le poste lit encore la version effective, pas la version future');
reset role;
select pg_temp.exige(exists (select 1 from public.approbation a where a.version_id=pg_temp.version()
  and a.etape='verification' and a.utilisateur_id=md5('demo:verification-a')::uuid
  and a.signature->>'actor'=a.utilisateur_id::text and a.signature->>'version'=a.version_id::text),
  'aucune usurpation de l’auteur de la décision');
select pg_temp.exige((select p.version_id from public.version_document v
  cross join lateral coreflow_private.plan_publication_applicable(v.document_id, now() + interval '59 minutes') p
  where v.id=pg_temp.version()) = pg_temp.version(), 'ancienne version avant la borne');
select pg_temp.exige((select p.version_id from public.version_document v
  cross join lateral coreflow_private.plan_publication_applicable(v.document_id, now() + interval '1 hour') p
  where v.id=pg_temp.version()) = current_setting('m052.next')::uuid, 'bascule exacte à la borne');
select pg_temp.exige((select array_agg(l.poste_id) = array[md5('m052:poste-a2')::uuid]
  from public.version_document v
  cross join lateral coreflow_private.plan_publication_applicable(v.document_id, now() + interval '1 hour') p
  join public.ligne_controle l on l.version_id=p.version_id
  where v.id=pg_temp.version()), 'R06 le nouveau poste reçoit la ligne à la borne et l’ancien poste est retiré');
select pg_temp.exige(coreflow_private.spc_plan_applicable(pg_temp.version(), now() + interval '59 minutes')
  and not coreflow_private.spc_plan_applicable(pg_temp.version(), now() + interval '1 hour')
  and coreflow_private.spc_plan_applicable(current_setting('m052.next')::uuid, now() + interval '1 hour'),
  'SPC utilise le même sélecteur de publication à la date effective');
select pg_temp.exige((select count(*) filter (where ecart->>'state'='unchanged' and ligne->>'frequency'='Horaire')=1
  and count(*) filter (where ecart->>'state'='modified' and ligne->>'frequency'='')=1
  from coreflow_private.plan_comparer(pg_temp.projet(),md5('m052:pfmea-complete')::uuid,md5('m052:pfmea-complete-v2')::uuid,
    (select jsonb_agg(jsonb_build_object('source',source,'frequency','Horaire'))
     from coreflow_private.plan_sources(pg_temp.projet(),md5('m052:pfmea-complete')::uuid)))),
  'reprise réservée au contrôle inchangé du même risque');
select pg_temp.refuse($q$update coreflow_private.plan_contenu set snapshot = snapshot where version_id = pg_temp.version()$q$,'23514');
select pg_temp.exige((select qualification #>> array[md5('demo:controle')::uuid::text,'calibrationId']
  from public.plan_publication where version_id = pg_temp.version()) = md5('demo:etalonnage')::uuid::text,
  'preuve exacte de publication conservée');
select pg_temp.exige((select snapshot #>> '{rows,0,msaDomain}' from coreflow_private.plan_contenu
    where version_id = pg_temp.version()) = 'Axe production'
  and (select snapshot #>> '{rows,0,msaDomain}' from coreflow_private.plan_contenu
    where version_id = current_setting('m052.next')::uuid) = 'Axe révisé'
  and (select qualification #>> array[md5('demo:controle')::uuid::text,'msaDomain']
    from public.plan_publication where version_id = current_setting('m052.next')::uuid) = 'Axe révisé',
  'domaine normalisé conservé dans chaque instantané publié et sa preuve');

insert into public.preuve_ppap (element_id, version_document_id, projet_id) values
  (md5('demo:element-7')::uuid, pg_temp.version(), pg_temp.projet());
select pg_temp.exige((select version_document_id from public.preuve_ppap
  where element_id = md5('demo:element-7')::uuid) = pg_temp.version(), 'PPAP conserve la version publiée exacte');

select coreflow_private.recevoir_operation(md5('m052:sync')::uuid, md5('demo:operateur-a')::uuid,
  pg_temp.projet(), now(), repeat('a',64), '{}');
insert into public.configuration_spc (id,suivi_id,projet_id,revision_caracteristique_id,type_carte,limites,regles,
  effectif,version_moteur,reference_statistique,date_effet,statut,domaine_msa,version_plan_id)
select md5(f.nom)::uuid,suivi_id,projet_id,revision_caracteristique_id,type_carte,limites,regles,
  effectif,version_moteur,reference_statistique,now() - f.decalage,statut,f.domaine,pg_temp.version()
from public.configuration_spc
cross join (values ('m052:config-alignee',interval '1 minute','Axe production'),
  ('m052:config-divergente',interval '2 minutes','Autre domaine')) f(nom,decalage,domaine)
where id = md5('demo:config')::uuid;
set local role service_role;
select pg_temp.refuse($q$insert into public.sous_groupe
  (id, configuration_id, projet_id, ligne_id, of_id, date_mesure, effectif_inspecte, operation_sync_id)
  select md5('m052:groupe')::uuid, md5('m052:config-alignee')::uuid, pg_temp.projet(), l.id, md5('demo:of')::uuid,
    now() - interval '1 second', 3, md5('m052:sync')::uuid
  from public.ligne_controle l where l.version_id = pg_temp.version()$q$,'23514');
select pg_temp.refuse($q$insert into public.sous_groupe
  (id, configuration_id, projet_id, ligne_id, of_id, date_mesure, effectif_inspecte, operation_sync_id)
  select md5('m052:groupe')::uuid, md5('demo:config')::uuid, pg_temp.projet(), l.id, md5('demo:of')::uuid,
    now(), 3, md5('m052:sync')::uuid
  from public.ligne_controle l where l.version_id = pg_temp.version()$q$,'23514','plan_spc_msa_domain');
select pg_temp.refuse($q$insert into public.sous_groupe
  (id, configuration_id, projet_id, ligne_id, of_id, date_mesure, effectif_inspecte, operation_sync_id)
  select md5('m052:groupe')::uuid, md5('m052:config-divergente')::uuid, pg_temp.projet(), l.id, md5('demo:of')::uuid,
    now(), 3, md5('m052:sync')::uuid
  from public.ligne_controle l where l.version_id = pg_temp.version()$q$,'23514','plan_spc_msa_domain');
insert into public.sous_groupe
  (id, configuration_id, projet_id, ligne_id, of_id, date_mesure, effectif_inspecte, operation_sync_id)
select md5('m052:groupe')::uuid, md5('m052:config-alignee')::uuid, pg_temp.projet(), l.id, md5('demo:of')::uuid,
  now(), 3, md5('m052:sync')::uuid
from public.ligne_controle l where l.version_id = pg_temp.version();
insert into public.qualification_sous_groupe (groupe_id, instrument_id, etalonnage_id, msa_id, decision)
values (md5('m052:groupe')::uuid, md5('demo:instrument')::uuid, md5('demo:etalonnage')::uuid,
  md5('m052:etude:prod-publiee')::uuid, 'accepte');
update public.operation_sync set etat = 'accepte', resultat_serveur = jsonb_build_object('groupe_id', md5('m052:groupe')::uuid)
where uuid = md5('m052:sync')::uuid;
set constraints all immediate;
select pg_temp.exige(exists (select 1 from public.sous_groupe where id = md5('m052:groupe')::uuid),
  'le sous-groupe utilise une ligne publiée applicable et conserve ses preuves');
reset role;

-- Le remplacement est une opération à deux temps sur le brouillon, avec archive immuable.
set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select set_config('m052.replacement_version', public.plan_surveillance_action(pg_temp.projet(),
  current_setting('m052.next')::uuid,1,'reviser')->>'id', true);
create function pg_temp.remplace(p_etag integer, p_action text, p_input jsonb)
returns jsonb language sql as $$
  select public.plan_surveillance_action(pg_temp.projet(), current_setting('m052.replacement_version')::uuid, p_etag, p_action, p_input)
$$;
select set_config('m052.preview', pg_temp.remplace(0,'generer',
  jsonb_build_object('pfmea',md5('m052:pfmea-complete')::uuid))::text, true);
select pg_temp.exige(current_setting('m052.preview')::jsonb #>> '{replacement,review}' is not null, 'comparaison avant remplacement');
select pg_temp.refuse($q$select pg_temp.remplace(0,'generer',
  jsonb_build_object('pfmea',md5('m052:pfmea-complete')::uuid,'replace',true,'review','faux'))$q$,'23514');
select pg_temp.remplace(0,'generer',jsonb_build_object('pfmea',md5('m052:pfmea-complete')::uuid,'replace',true,
  'review',current_setting('m052.preview')::jsonb #>> '{replacement,review}'));
select pg_temp.remplace(1,'enregistrer',jsonb_build_object('criteria','Sortie', 'rows',(
  select jsonb_agg(x.row || '{"frequency":"À chaque poste"}'::jsonb)
  from jsonb_array_elements(public.plan_surveillance_lire(pg_temp.projet())->'plans') p(plan)
  cross join lateral jsonb_array_elements(p.plan->'versions') v(version)
  cross join lateral jsonb_array_elements(v.version->'rows') x(row)
  where v.version->>'id'=current_setting('m052.replacement_version'))));
select set_config('m052.preview', pg_temp.remplace(2,'generer',
  jsonb_build_object('pfmea',md5('m052:pfmea-complete-v2')::uuid))::text,true);
select pg_temp.remplace(2,'generer',jsonb_build_object('pfmea',md5('m052:pfmea-complete-v2')::uuid,'replace',true,
  'review',current_setting('m052.preview')::jsonb #>> '{replacement,review}'));
select pg_temp.refuse($q$select pg_temp.remplace(2,'generer',
  jsonb_build_object('pfmea',md5('m052:pfmea-complete-v2')::uuid))$q$,'40001');
reset role;
select pg_temp.exige((select count(*)=2 from coreflow_private.plan_remplacement
  where version_id=current_setting('m052.replacement_version')::uuid), 'historique des deux remplacements');
select pg_temp.exige((select count(*)=2 from coreflow_private.plan_remplacement p
  cross join lateral jsonb_array_elements(p.avant->'rows') x(row)
  where p.version_id=current_setting('m052.replacement_version')::uuid and p.etag=2 and x.row->>'frequency'='À chaque poste'),
  'les anciennes fréquences sont conservées dans l’archive');
select pg_temp.refuse($q$update coreflow_private.plan_remplacement set avant='{}'$q$,'23514');

set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select set_config('m052.replacement_version', public.plan_surveillance_action(pg_temp.projet(),
  md5('demo:version-plan')::uuid,0,'reviser')->>'id', true);
select pg_temp.remplace(0,'generer',jsonb_build_object('pfmea',md5('demo:version-amdec')::uuid));
select pg_temp.remplace(1,'soumettre',pg_temp.donnees());
select pg_temp.acteur('demo:verification-a');
select pg_temp.remplace(2,'refuser','{"attested":true,"step":"verification","reason":"Fréquence à justifier"}');
select pg_temp.refuse($q$select pg_temp.remplace(2,'verifier','{"attested":true}')$q$,'23514');
reset role;
select pg_temp.exige(exists (select 1 from coreflow_private.plan_decision_preuve p join public.approbation a on a.id=p.decision_id
  where a.version_id=current_setting('m052.replacement_version')::uuid and a.decision='refuse' and p.motif='Fréquence à justifier'),
  'motif de refus rattaché à la décision');
select pg_temp.exige((select statut='publie' from public.version_document where id=md5('demo:version-plan')::uuid),
  'la version héritée reste publiée');

rollback;
