-- À exécuter dans la transaction de M06.7, après les assertions historiques.
select set_config('m0613.dossier',d.id::text,true)
from public.version_document v join public.dossier_ppap d on d.document_id=v.document_id
where v.id=current_setting('m067.revocation')::uuid;
select set_config('m0613.historique',d.id::text,true)
from public.version_document v join public.dossier_ppap d on d.document_id=v.document_id
where v.id=current_setting('m066b.version')::uuid;

insert into public.affectation (utilisateur_id,entreprise_id,site_id,projet_id,role_id)
select md5('demo:verification-a')::uuid,p.entreprise_id,p.site_id,p.id,'chef'
from public.projet p where p.id=pg_temp.projet();
set local role authenticated;
select pg_temp.acteur('demo:verification-a');
select pg_temp.refuse($q$select public.ppap_responsable_modifier(current_setting('m0613.dossier')::uuid,
  md5('demo:qualite-a')::uuid,'Chef sans habilitation')$q$,'42501','ppap_responsable_habilitation');
reset role;

insert into coreflow_private.ppap_habilitation_responsable
  (dossier_id,projet_id,chef_id,processus_id,profil_id,type_plan,exigence_client)
select current_setting('m0613.dossier')::uuid,pg_temp.projet(),md5('demo:verification-a')::uuid,o.processus_id,
  current_setting('m066b.profil')::uuid,'safe_launch','Exigence Safe Launch de recette'
from public.operation o where o.id=md5('demo:operation')::uuid;

set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select pg_temp.refuse($q$select public.ppap_responsable_modifier(current_setting('m0613.dossier')::uuid,
  md5('demo:qualite-a')::uuid,'Droit U seul')$q$,'42501','ppap_responsable_habilitation');
select pg_temp.acteur('demo:verification-a');
select pg_temp.refuse($q$select public.ppap_responsable_modifier(current_setting('m0613.historique')::uuid,
  md5('demo:qualite-a')::uuid,'Autre dossier du même projet')$q$,'42501','ppap_responsable_habilitation');
select pg_temp.refuse($q$select public.ppap_responsable_modifier(current_setting('m0613.dossier')::uuid,
  md5('demo:qualite-b')::uuid,'Autre entreprise')$q$,'42501','ppap_responsable_cible');
select pg_temp.refuse($q$select public.ppap_responsable_modifier(current_setting('m0613.dossier')::uuid,
  md5('demo:verification-a')::uuid,'Auto-attribution')$q$,'42501','ppap_responsable_cible');
select public.ppap_responsable_modifier(current_setting('m0613.dossier')::uuid,md5('demo:qualite-a')::uuid,'Désignation autorisée');
select public.ppap_responsable_modifier(current_setting('m0613.dossier')::uuid,md5('demo:qualite-a')::uuid,'Rejeu');
select pg_temp.acteur('demo:qualite-a');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m067.revocation')::uuid)->>'etat'='valide',
  'La désignation rétablit le lien Safe Launch avec le profil et le processus exacts');
select pg_temp.acteur('demo:verification-a');
select pg_temp.refuse($q$select public.ppap_responsable_modifier(current_setting('m0613.dossier')::uuid,null,'  ')$q$,
  '23514','ppap_responsable_motif');
select public.ppap_responsable_modifier(current_setting('m0613.dossier')::uuid,null,'Fin du mandat');
select public.ppap_responsable_modifier(current_setting('m0613.dossier')::uuid,null,'Rejeu');
select pg_temp.acteur('demo:qualite-a');
select pg_temp.refuse($q$select public.ppap_plan7_associer(current_setting('m067.revocation')::uuid,
  current_setting('m066b.document')::uuid,current_setting('m066b.offset'),pg_temp.version())$q$,
  '42501','ppap_plan_responsable');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid)->>'source_id'=pg_temp.version()::text,
  'La preuve historique conserve sa version Plan');
reset role;

select pg_temp.exige((select count(*)=2 from public.audit_log
  where objet=current_setting('m0613.dossier') and action in ('ppap.responsable_designe','ppap.responsable_revoque')
    and utilisateur_id=md5('demo:verification-a')::uuid and motif in ('Désignation autorisée','Fin du mandat')),
  'Seules les mutations effectives sont journalisées avec acteur et motif');
select pg_temp.exige(not has_table_privilege('authenticated','coreflow_private.ppap_habilitation_responsable','INSERT')
  and not has_table_privilege('service_role','coreflow_private.ppap_habilitation_responsable','INSERT'),
  'Le registre n’est pas ouvert au provisionnement applicatif');

insert into public.processus (id,projet_id,libelle)
values (md5('m0613:processus-voisin')::uuid,md5('demo:projet-c')::uuid,'Processus voisin');
update coreflow_private.ppap_habilitation_responsable
set projet_id=md5('demo:projet-c')::uuid,processus_id=md5('m0613:processus-voisin')::uuid,
  profil_id=null,type_plan='production',exigence_client=null
where dossier_id=current_setting('m0613.dossier')::uuid;
set local role authenticated;
select pg_temp.acteur('demo:verification-a');
select pg_temp.refuse($q$select public.ppap_responsable_modifier(current_setting('m0613.dossier')::uuid,
  md5('demo:qualite-a')::uuid,'Habilitation autre projet')$q$,'42501','ppap_responsable_habilitation');
reset role;

update coreflow_private.ppap_habilitation_responsable set projet_id=pg_temp.projet(),processus_id=md5('demo:processus')::uuid
where dossier_id=current_setting('m0613.dossier')::uuid;
delete from public.affectation where utilisateur_id=md5('demo:verification-a')::uuid
  and projet_id=pg_temp.projet() and role_id='chef';
set local role authenticated;
select pg_temp.acteur('demo:verification-a');
select pg_temp.refuse($q$select public.ppap_responsable_modifier(current_setting('m0613.dossier')::uuid,
  md5('demo:qualite-a')::uuid,'Affectation chef retirée')$q$,'42501','ppap_responsable_habilitation');
reset role;
