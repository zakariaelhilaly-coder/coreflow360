-- Base jetable avec migrations, seed et candidat M06.2. Données et preuves fictives de recette.
begin;
create function pg_temp.exige(test boolean, libelle text) returns void language plpgsql as $$
begin
  if test is distinct from true then raise exception 'Échec : %', libelle; end if;
end $$;
create function pg_temp.refuse(requete text, attendu text) returns void language plpgsql as $$
begin
  begin
    execute requete;
  exception when others then
    if sqlstate = attendu then return; end if;
    raise;
  end;
  raise exception 'Refus % attendu', attendu;
end $$;
create function pg_temp.demo(nom text) returns uuid language sql immutable as $$
  select md5('demo:' || nom)::uuid;
$$;
create function pg_temp.test_id(nom text) returns uuid language sql stable as $$
  select nullif(current_setting('m062.' || nom, true), '')::uuid;
$$;

insert into public.affectation(utilisateur_id, entreprise_id, site_id, projet_id, role_id)
  values (pg_temp.demo('qualite-a'), pg_temp.demo('entreprise-a'), pg_temp.demo('site-a'), null, 'qualite'),
         (pg_temp.demo('atelier-a'), pg_temp.demo('entreprise-a'), pg_temp.demo('site-a'), pg_temp.demo('projet-a'), 'qualite');
select set_config('m062.plan_snapshot', (select to_jsonb(v)::text from public.version_document v
  where id = pg_temp.demo('version-plan')), true);
select set_config('m062.group_proof', (select to_jsonb(q)::text from public.qualification_sous_groupe q
  where groupe_id = pg_temp.demo('groupe')), true);

set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.demo('qualite-a')::text, true);
select pg_temp.refuse($q$select public.msa_lire(pg_temp.demo('site-b'), pg_temp.demo('projet-b'))$q$, '42501');
select pg_temp.refuse($q$select public.msa_resultat_serveur(null,null,0,'{}',null)$q$, '42501');
select set_config('m062.instrument', public.msa_instrument(pg_temp.demo('site-a'),
  '{"code":"M062","designation":"Instrument recette","type":"Micromètre","resolution":0.001,"unite":"mm","msa":true,"calibration":true}')::text, true);
select pg_temp.exige(public.msa_instrument(pg_temp.demo('site-a'),
  '{"code":"M062","designation":"Fiche corrigée","type":"Micromètre","resolution":0.001,"unite":"mm","msa":true,"calibration":true,"etag":0,"reason":"Recette"}',
  pg_temp.test_id('instrument')) = pg_temp.test_id('instrument'), 'édition avec jeton');
select pg_temp.refuse($q$select public.msa_instrument(pg_temp.demo('site-a'),
  '{"code":"M062","designation":"Édition concurrente","type":"Micromètre","resolution":0.001,"unite":"mm","msa":true,"calibration":true,"etag":0,"reason":"Recette"}',
  pg_temp.test_id('instrument'))$q$, '40001');
-- Le reste de la recette utilise bien le moyen du plan publié et du sous-groupe du seed.
select set_config('m062.instrument', pg_temp.demo('instrument')::text, true);
select set_config('m062.study', public.msa_creer(pg_temp.demo('site-a'), pg_temp.demo('projet-a'), jsonb_build_object(
  'instrument', pg_temp.test_id('instrument'), 'revision', pg_temp.demo('revision'), 'title', 'Recette',
  'method', 'anova', 'effect', now() - interval '1 day'))::text, true);
select pg_temp.exige(public.msa_action(pg_temp.test_id('study'), 0, 'save', jsonb_build_object('observations', (
  select jsonb_agg(jsonb_build_object('part', 'P' || piece, 'operator', pg_temp.demo(acteur),
    'trial', essai, 'value', 10 + piece * 5 + essai))
  from generate_series(1,2) piece cross join generate_series(1,2) essai
  cross join (values ('qualite-a'),('operateur-a')) as x(acteur)
))) = 1, 'saisie');
select pg_temp.refuse($q$select public.msa_action(pg_temp.test_id('study'),0,'save','{"observations":[]}')$q$,'40001');
select pg_temp.refuse($q$select public.msa_action(pg_temp.test_id('study'),1,'save','{"observations":[]}')$q$,'22023');
select pg_temp.exige(jsonb_array_length(public.msa_entree_calcul(pg_temp.test_id('study'))->'observations') = 8, 'instantané de calcul');
select set_config('m062.cert', (public.msa_reserver_certificat(pg_temp.demo('site-a'), pg_temp.test_id('instrument'))->>'id'), true);
select pg_temp.refuse($q$select public.msa_enregistrer_etalonnage(pg_temp.test_id('cert'),now(),now()+interval '1 day','accepte')$q$,'22023');
reset role;

-- Métadonnées Storage de recette pour exercer les politiques SQL et le chemin nominal.
grant insert, select on storage.objects to authenticated;
set local role authenticated;
insert into storage.objects(bucket_id,name,metadata) values ('coreflow-documents-prives',
  format('certificats/%s/%s/certificat.pdf', pg_temp.demo('site-a'), pg_temp.test_id('cert')),
  '{"mimetype":"application/pdf","size":150}');
select pg_temp.refuse($q$insert into storage.objects(bucket_id,name) values
  ('coreflow-documents-prives','certificats/faux.pdf')$q$,'42501');
select pg_temp.exige(public.msa_enregistrer_etalonnage(pg_temp.test_id('cert'), now()-interval '3 days', now()+interval '3 days','accepte')
  = pg_temp.test_id('cert'), 'étalonnage et certificat');
select pg_temp.exige(not exists (select 1 from storage.objects where bucket_id='coreflow-documents-prives'), 'lecture Storage directe fermée');
reset role;

-- Seuil artificiel et enveloppes factices limités à cette transaction.
insert into coreflow_private.msa_profil(id,projet_id,methode,reference,revision,valide_par,criteres)
  values (md5('m062:profil')::uuid,pg_temp.demo('projet-a'),'anova','RECETTE',1,pg_temp.demo('verification-a'),'{"maxPercentRR":100}');
set local role service_role;
select pg_temp.exige(public.msa_resultat_serveur(pg_temp.test_id('study'), pg_temp.demo('qualite-a'), 1,
  '{"method":"anova","engineVersion":"test-fixture","result":{"percentRR":10,"ndc":10}}') = 2, 'résultat serveur');
reset role;
select pg_temp.exige((select interpretation = 'non_evalue' from coreflow_private.msa_travail
  where etude_id = pg_temp.test_id('study')), 'sans profil le résultat est non évalué');
set local role service_role;
select pg_temp.exige(public.msa_resultat_serveur(pg_temp.test_id('study'), pg_temp.demo('qualite-a'), 2,
  '{"method":"anova","engineVersion":"test-fixture","result":{"percentRR":10,"ndc":10}}',md5('m062:profil')::uuid) = 3, 'profil versionné');
reset role;

set local role authenticated;
select pg_temp.exige(public.msa_action(pg_temp.test_id('study'),3,'submit') = 4,'soumission');
select pg_temp.refuse($q$select public.msa_action(pg_temp.test_id('study'),4,'verify')$q$,'23514');
select set_config('request.jwt.claim.sub', pg_temp.demo('verification-a')::text, true);
select pg_temp.refuse($q$select public.msa_action(pg_temp.test_id('study'),4,'verify')$q$,'23514');
reset role;
insert into coreflow_private.msa_signature(etude_id,etape,acteur,jeton,decision,motif,preuve)
  values (pg_temp.test_id('study'),'verification',pg_temp.demo('verification-a'),4,'accepte','Recette','{"fixture":true}');
set local role authenticated;
select pg_temp.exige(public.msa_action(pg_temp.test_id('study'),4,'verify') = 5,'vérification');
select pg_temp.refuse($q$select public.msa_action(pg_temp.test_id('study'),5,'approve')$q$,'23514');
reset role;
insert into coreflow_private.msa_signature(etude_id,etape,acteur,jeton,decision,decision_msa,restrictions,motif,preuve)
  values (pg_temp.test_id('study'),'approbation',pg_temp.demo('atelier-a'),5,'accepte','conditionnel','SURVEILLANCE','Recette','{"fixture":true}');
set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.demo('atelier-a')::text, true);
select pg_temp.exige(public.msa_action(pg_temp.test_id('study'),5,'approve') = 6,'approbation');
select pg_temp.exige(public.msa_action(pg_temp.test_id('study'),6,'publish') = 7,'publication');
reset role;
insert into public.preuve_ppap(element_id, version_document_id, projet_id)
  select pg_temp.demo('element-8'), version_id, projet_id from public.etude_msa where id = pg_temp.test_id('study');
select pg_temp.exige(exists (select 1 from public.preuve_ppap p join public.etude_msa m on m.version_id = p.version_document_id
  where p.element_id = pg_temp.demo('element-8') and m.id = pg_temp.test_id('study')), 'preuve PPAP 8 dans la version exacte');

insert into coreflow_private.msa_domaine(projet_id,instrument_id,revision_id,methode,contexte,etude_id,debut,fin,valide_par,
  autorise_conditionnel,restrictions,justification)
values
  (pg_temp.demo('projet-a'),pg_temp.test_id('instrument'),pg_temp.demo('revision'),'anova','autorise',pg_temp.test_id('study'),
    now()-interval '1 day',now()+interval '10 days',pg_temp.demo('atelier-a'),true,'SURVEILLANCE','Recette'),
  (pg_temp.demo('projet-a'),pg_temp.test_id('instrument'),pg_temp.demo('revision'),'anova','bloque',pg_temp.test_id('study'),
    now()-interval '1 day',now()+interval '10 days',pg_temp.demo('atelier-a'),false,null,'Recette');
create function pg_temp.qualifier(contexte text, instant timestamptz) returns jsonb language sql stable as $$
  select coreflow_private.msa_qualification(pg_temp.demo('site-a'),pg_temp.demo('projet-a'),pg_temp.test_id('instrument'),
    pg_temp.demo('revision'),'anova',instant,contexte);
$$;
select pg_temp.exige(pg_temp.qualifier('bloque',now())->>'reason' = 'restrictions_unverified', 'conditionnel bloqué');
select pg_temp.exige((pg_temp.qualifier('autorise',now())->>'allowed')::boolean, 'conditionnel validé et borné');
select pg_temp.exige(coreflow_private.msa_qualification(pg_temp.demo('site-a'),pg_temp.demo('projet-a'),pg_temp.test_id('instrument'),
  pg_temp.demo('revision'),'moyenne_etendue',now(),'autorise')->>'reason' = 'scope_missing', 'méthodes indépendantes');
select pg_temp.exige(pg_temp.qualifier('autorise',now()+interval '3 days')->>'state' = 'expired', 'borne haute exclue');
select pg_temp.exige(pg_temp.qualifier('autorise',now()-interval '1 hour')->>'allowed' = 'false', 'pas de preuve rétroactive');
select pg_temp.exige(coreflow_private.msa_echeances(interval '4 days') >= 1, 'événement échéance');
select pg_temp.exige(coreflow_private.msa_echeances(interval '4 days') = 0, 'rejeu outbox idempotent');
insert into public.etalonnage(id,instrument_id,date_effet,echeance,certificat,decision)
values (md5('m062:retal')::uuid,pg_temp.test_id('instrument'),now()+interval '1 day',
  now()+interval '8 days',format('certificats/%s/%s/certificat.pdf',pg_temp.demo('site-a'),md5('m062:retal')::uuid),'accepte');
select pg_temp.exige(pg_temp.qualifier('autorise',now())->>'calibrationId' = pg_temp.test_id('cert')::text, 'ancienne preuve historique');
select pg_temp.exige(pg_temp.qualifier('autorise',now()+interval '4 days')->>'calibrationId' = md5('m062:retal')::uuid::text, 'réétalonnage applicable');
select pg_temp.exige((select to_jsonb(v)::text from public.version_document v where id=pg_temp.demo('version-plan'))
  = current_setting('m062.plan_snapshot'), 'version plan inchangée');
select pg_temp.exige((select to_jsonb(q)::text from public.qualification_sous_groupe q where groupe_id=pg_temp.demo('groupe'))
  = current_setting('m062.group_proof'), 'preuve du sous-groupe inchangée');

-- Une nouvelle étude refusée bloque au lieu de réutiliser une ancienne décision favorable.
insert into public.document(id, projet_id, type, libelle)
  values (md5('m062:refus-doc')::uuid, pg_temp.demo('projet-a'), 'msa', 'Recette refus');
insert into public.version_document(id, document_id, projet_id, numero)
  values (md5('m062:refus-ver')::uuid, md5('m062:refus-doc')::uuid, pg_temp.demo('projet-a'), 1);
insert into public.etude_msa(id,instrument_id,site_id,projet_id,revision_caracteristique_id,version_id,methode,decision,date_effet)
  values (md5('m062:refus')::uuid,pg_temp.test_id('instrument'),pg_temp.demo('site-a'),pg_temp.demo('projet-a'),
    pg_temp.demo('revision'),md5('m062:refus-ver')::uuid,'anova','refuse',now()+interval '1 day');
update public.version_document set statut='verification' where id=md5('m062:refus-ver')::uuid;
insert into public.approbation(version_id,utilisateur_id,etape,decision,signature) values
  (md5('m062:refus-ver')::uuid,pg_temp.demo('verification-a'),'verification','accepte','{"fixture":true}'),
  (md5('m062:refus-ver')::uuid,pg_temp.demo('atelier-a'),'approbation','accepte','{"fixture":true}');
update public.version_document set statut='approuve' where id=md5('m062:refus-ver')::uuid;
insert into coreflow_private.msa_domaine(projet_id,instrument_id,revision_id,methode,contexte,etude_id,debut,fin,valide_par,justification)
  values (pg_temp.demo('projet-a'),pg_temp.test_id('instrument'),pg_temp.demo('revision'),'anova','refuse',
    md5('m062:refus')::uuid,now(),now()+interval '10 days',pg_temp.demo('atelier-a'),'Recette');
select pg_temp.exige(pg_temp.qualifier('refuse',now()+interval '2 days')->>'reason' = 'study_rejected', 'MSA refusée');

set local role authenticated;
select set_config('request.jwt.claim.sub', pg_temp.demo('qualite-b')::text, true);
select pg_temp.refuse($q$select public.msa_lire(pg_temp.demo('site-a'),pg_temp.demo('projet-a'))$q$,'42501');
select pg_temp.refuse($q$select public.msa_action(pg_temp.test_id('study'),7,'publish')$q$,'42501');
select pg_temp.exige(not exists (select 1 from public.etude_msa where id=pg_temp.test_id('study')), 'isolation lecture directe');
select set_config('request.jwt.claim.sub', pg_temp.demo('verification-a')::text, true);
select pg_temp.refuse($q$select public.msa_lire(pg_temp.demo('site-a'),pg_temp.demo('projet-c'))$q$,'42501');
select pg_temp.refuse($q$select public.msa_lire(pg_temp.demo('site-b'),pg_temp.demo('projet-a'))$q$,'42501');
select set_config('request.jwt.claim.sub', pg_temp.demo('suspendu-a')::text, true);
select pg_temp.refuse($q$select public.msa_lire(pg_temp.demo('site-a'),pg_temp.demo('projet-a'))$q$,'42501');
reset role;
select pg_temp.refuse($q$update public.etude_msa set ndc=99 where id=pg_temp.test_id('study')$q$,'23514');
rollback;
