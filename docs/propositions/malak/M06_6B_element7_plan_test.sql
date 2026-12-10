-- Exécuter avant le ROLLBACK de M05_2_plan_surveillance_test.sql, dans la même session.
-- Réutilise les deux publications réalisées par le vrai workflow Plan de cette recette.
set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select set_config('m066b.version',public.ppap_creer(pg_temp.projet(),gen_random_uuid(),'Recette élément 7',3)->>'version',true);
select set_config('m066b.profil',public.ppap_publier_profil(pg_temp.projet(),3,'Recette Plan',
  (select jsonb_agg(jsonb_build_object('numero',n,'decision',case when n=7 then 'soumettre' else 'non_applicable' end,
    'justification',case when n<>7 then 'Exemption synthétique' end)) from generate_series(1,18)n))->>'id',true);
select public.ppap_associer_profil(current_setting('m066b.version')::uuid,current_setting('m066b.profil')::uuid);
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid)->>'etat'='mandat_absent','Désignation nécessaire');
select pg_temp.refuse('select * from coreflow_private.ppap_mandat_plan','42501');
reset role;

insert into coreflow_private.ppap_mandat_plan(dossier_id,responsable_id,processus_id)
select d.id,md5('demo:qualite-a')::uuid,o.processus_id
from public.version_document v join public.dossier_ppap d on d.document_id=v.document_id
cross join public.operation o where v.id=current_setting('m066b.version')::uuid and o.id=md5('demo:operation')::uuid;
select set_config('m066b.document',v.document_id::text,true) from public.version_document v where v.id=pg_temp.version();
select set_config('m066b.avant',to_char((date_effet-interval '1 microsecond') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US')||'Z',true),
  set_config('m066b.apres',to_char(date_effet at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US')||'Z',true)
from public.plan_publication where version_id=current_setting('m052.next')::uuid;
select set_config('m066b.offset',to_char((current_setting('m066b.avant')::timestamptz+interval '1 hour') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US')||'+01:00',true);
insert into public.document(id,projet_id,type,libelle) values
  (md5('m066b:plan-externe')::uuid,md5('demo:projet-b')::uuid,'plan','Plan externe confidentiel');
insert into public.plan_surveillance(projet_id,document_id,type)
values (md5('demo:projet-b')::uuid,md5('m066b:plan-externe')::uuid,'production');
insert into public.processus(id,projet_id,libelle)
values (md5('m066b:autre-processus')::uuid,pg_temp.projet(),'Autre processus du même projet');
set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid)->>'etat'='selection_absente','Date nécessaire');
select pg_temp.exige(jsonb_array_length(public.ppap_plan7_lire(current_setting('m066b.version')::uuid)->'options')>=2,
  'Plusieurs documents visibles exigent un choix explicite');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid,md5('m066b:plan-externe')::uuid,
  current_setting('m066b.offset'))->>'etat'='source_invisible','Retours indistincts pour les sources hors entreprise');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid,current_setting('m066b.document')::uuid,
  '2026-02-30T12:00+00:00')->>'etat'='date_invalide','Date invalide');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid,current_setting('m066b.document')::uuid,
  current_setting('m066b.offset'))->>'etat'='type_incompatible','Safe Launch exige une règle client explicite');
reset role;
update coreflow_private.ppap_mandat_plan set type_plan='safe_launch',profil_id=current_setting('m066b.profil')::uuid,
  exigence_client='Exigence Safe Launch du profil synthétique',processus_id=md5('m066b:autre-processus')::uuid
  where dossier_id=(select d.id from public.dossier_ppap d join public.version_document v on v.document_id=d.document_id
    where v.id=current_setting('m066b.version')::uuid);
set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid,current_setting('m066b.document')::uuid,
  current_setting('m066b.offset'))->>'etat'='processus_incompatible','Un autre processus du même projet ne convient pas');
reset role;
update coreflow_private.ppap_mandat_plan m set processus_id=o.processus_id
  from public.dossier_ppap d join public.version_document v on v.document_id=d.document_id
  cross join public.operation o where d.id=m.dossier_id and v.id=current_setting('m066b.version')::uuid
    and o.id=md5('demo:operation')::uuid;
set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid,current_setting('m066b.document')::uuid,
  current_setting('m066b.offset'))->>'version_id'=pg_temp.version()::text,'Fuseau et ancienne version avant effet');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid,current_setting('m066b.document')::uuid,
  current_setting('m066b.apres'))->>'version_id'=current_setting('m052.next'),'Nouvelle version effective');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid,current_setting('m066b.document')::uuid,
  '2000-01-01T00:00Z')->>'etat'='publication_absente','Publication future à la date du dossier');
select pg_temp.refuse($q$select public.ppap_plan7_associer(current_setting('m066b.version')::uuid,current_setting('m066b.document')::uuid,
  current_setting('m066b.offset'),current_setting('m052.next')::uuid)$q$,'23514','ppap_plan_selection_invalide');
select pg_temp.acteur('demo:verification-a');
select pg_temp.refuse($q$select public.ppap_plan7_associer(current_setting('m066b.version')::uuid,current_setting('m066b.document')::uuid,
  current_setting('m066b.offset'),pg_temp.version())$q$,'42501','ppap_plan_responsable');
select pg_temp.acteur('demo:qualite-a');
select public.ppap_plan7_associer(current_setting('m066b.version')::uuid,current_setting('m066b.document')::uuid,
  current_setting('m066b.offset'),pg_temp.version());
select pg_temp.exige((public.ppap_completude(current_setting('m066b.version')::uuid)->>'complet')::boolean,'La preuve Plan doit satisfaire le profil');
select public.ppap_psw_enregistrer(current_setting('m066b.version')::uuid,0,
  '{"fournisseur":"Recette","site":"A","motif":"Initial","resultats":"Documentés","ecarts":"Aucun","declaration":"Texte non signé"}');
select public.ppap_psw_soumettre(current_setting('m066b.version')::uuid,1);
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid)->>'source_id'=pg_temp.version()::text,
  'Relecture historique de l’UUID exact');
reset role;
select pg_temp.exige((select production=current_setting('m066b.avant')::timestamptz and fuseau='+01:00'
  and source_id=pg_temp.version() from coreflow_private.ppap_plan7 where version_id=current_setting('m066b.version')::uuid),
  'Instant UTC et décalage conservés');
select pg_temp.refuse($q$update coreflow_private.ppap_plan7 set production=now()
  where version_id=current_setting('m066b.version')::uuid$q$,'23514');
delete from auth.sessions where id=md5('m052:session:demo:qualite-a')::uuid;
set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select pg_temp.refuse($q$select public.ppap_plan7_lire(current_setting('m066b.version')::uuid)$q$,'42501');
reset role;
