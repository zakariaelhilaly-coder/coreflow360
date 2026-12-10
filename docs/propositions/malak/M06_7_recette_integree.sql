-- Ajouter ce bloc après M06_6B_element7_plan_test.sql, avant le rollback final de la recette Plan.
-- Lancer uniquement sur une base jetable avec les migrations de la composition.
reset role;

with chaine as (
  select pr.id projet, l.revision_caracteristique_id revision_apqp, s.controle_amdec_id controle_pfmea,
    p.version_id plan_publie, q.msa_id etude_msa, q.etalonnage_id etalonnage,
    c.id configuration_spc, sg.id sous_groupe, f.version_id version_ppap, f.production
  from coreflow_private.ppap_plan7 f
  join public.projet pr on pr.id=f.projet_id
  join public.element_ppap e on e.version_id=f.version_id and e.numero=7
  join public.preuve_ppap pp on pp.element_id=e.id and pp.version_document_id=f.source_id
  join coreflow_private.ppap_preuve_soumise historique on historique.element_id=e.id
    and historique.version_document_id=pp.version_document_id and historique.etat='valide'
  join public.plan_publication p on p.version_id=f.source_id and p.projet_id=pr.id and p.date_effet=f.date_effet
  join public.ligne_controle l on l.version_id=p.version_id and l.projet_id=pr.id
  join public.source_controle s on s.ligne_id=l.id
  join public.controle_amdec a on a.id=s.controle_amdec_id and a.projet_id=pr.id
  join public.risque_caracteristique rc on rc.risque_id=a.risque_id
    and rc.revision_caracteristique_id=l.revision_caracteristique_id
  join public.revision_caracteristique r on r.id=rc.revision_caracteristique_id and r.projet_id=pr.id
  join public.sous_groupe sg on sg.ligne_id=l.id and sg.projet_id=pr.id and sg.id=md5('m052:groupe')::uuid
  join public.configuration_spc c on c.id=sg.configuration_id and c.version_plan_id=p.version_id
    and c.revision_caracteristique_id=r.id
  join public.qualification_sous_groupe q on q.groupe_id=sg.id and q.instrument_id=l.instrument_id
  where f.version_id=current_setting('m066b.version')::uuid
    and c.domaine_msa=p.qualification->s.controle_amdec_id::text->>'msaDomain'
    and q.msa_id::text=p.qualification->s.controle_amdec_id::text->>'msaId'
    and q.etalonnage_id::text=p.qualification->s.controle_amdec_id::text->>'calibrationId'
)
select pg_temp.exige(count(*)=1,'Mission M06.7 : chaîne exacte des six Core Tools') from chaine;

-- Réactiver une session fictive que le scénario précédent a révoquée.
insert into auth.sessions(id,user_id,created_at,updated_at)
values(md5('m052:session:demo:qualite-a')::uuid,md5('demo:qualite-a')::uuid,now(),now());
set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select set_config('m067.revocation',public.ppap_creer(pg_temp.projet(),gen_random_uuid(),'M06.7 · Mandat de recette',3)->>'version',true);
select public.ppap_associer_profil(current_setting('m067.revocation')::uuid,current_setting('m066b.profil')::uuid);
reset role;
insert into coreflow_private.ppap_mandat_plan(dossier_id,responsable_id,processus_id,profil_id,type_plan,exigence_client)
select d.id,m.responsable_id,m.processus_id,m.profil_id,m.type_plan,m.exigence_client
from public.version_document v join public.dossier_ppap d on d.document_id=v.document_id
cross join coreflow_private.ppap_mandat_plan m
join public.dossier_ppap historique on historique.id=m.dossier_id
join public.version_document ancienne on ancienne.document_id=historique.document_id
where v.id=current_setting('m067.revocation')::uuid and ancienne.id=current_setting('m066b.version')::uuid;
set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select public.ppap_plan7_associer(current_setting('m067.revocation')::uuid,current_setting('m066b.document')::uuid,
  current_setting('m066b.offset'),pg_temp.version());
reset role;
delete from coreflow_private.ppap_mandat_plan m using public.dossier_ppap d,public.version_document v
where m.dossier_id=d.id and v.document_id=d.document_id
  and v.id in(current_setting('m067.revocation')::uuid,current_setting('m066b.version')::uuid);
set local role authenticated;
select pg_temp.acteur('demo:qualite-a');
select pg_temp.refuse($q$select public.ppap_plan7_associer(current_setting('m067.revocation')::uuid,
  current_setting('m066b.document')::uuid,current_setting('m066b.offset'),pg_temp.version())$q$,
  '42501','ppap_plan_responsable');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m067.revocation')::uuid)->>'etat'='mandat_absent'
  and not (public.ppap_completude(current_setting('m067.revocation')::uuid)->>'complet')::boolean,
  'La révocation ferme l’association et invalide la complétude du brouillon');
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m066b.version')::uuid)->>'source_id'=pg_temp.version()::text
  and (public.ppap_completude(current_setting('m066b.version')::uuid)->>'complet')::boolean,
  'La révocation ne change pas la preuve PPAP historique');
reset role;
select pg_temp.exige((
  select count(*)=2 from public.audit_log
  where action='DELETE' and objet='ppap_mandat_plan' and avant->>'dossier_id' in (
    select d.id::text from public.dossier_ppap d join public.version_document v on v.document_id=d.document_id
    where v.id in(current_setting('m067.revocation')::uuid,current_setting('m066b.version')::uuid)
  )
),'Les révocations de fixture laissent deux traces');
