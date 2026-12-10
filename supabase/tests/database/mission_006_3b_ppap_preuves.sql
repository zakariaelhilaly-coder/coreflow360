begin;

create function pg_temp.exige(ok boolean, detail text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception '%', detail; end if;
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
    set_config('request.jwt.claims',jsonb_build_object('session_id',md5('m064:' || nom)::uuid)::text,true)
$$;
create function pg_temp.approuver(p_version uuid) returns void language plpgsql as $$
begin
  update public.version_document set statut = 'verification' where id = p_version;
  insert into public.approbation (version_id,utilisateur_id,etape,decision,signature) values
    (p_version,md5('demo:verification-a')::uuid,'verification','accepte','{"recette":true}'),
    (p_version,md5('demo:qualite-a')::uuid,'approbation','accepte','{"recette":true}');
  update public.version_document set statut = 'approuve' where id = p_version;
end $$;

insert into auth.sessions (id,user_id,created_at,updated_at)
select md5('m064:' || nom)::uuid, md5('demo:' || nom)::uuid, now(), now()
from unnest(array['qualite-a','operateur-a','qualite-b']) nom;
insert into public.document (id,projet_id,type,libelle)
values (md5('m064:autre-doc')::uuid,md5('demo:projet-b')::uuid,'amdec','Autre entreprise');
insert into public.version_document (id,document_id,projet_id,numero) values
  (md5('m064:autre-version')::uuid,md5('m064:autre-doc')::uuid,md5('demo:projet-b')::uuid,1),
  (md5('m064:amdec2')::uuid,md5('demo:doc-amdec')::uuid,md5('demo:projet-a')::uuid,2),
  (md5('m064:amdec3')::uuid,md5('demo:doc-amdec')::uuid,md5('demo:projet-a')::uuid,3);

set local role anon;
select pg_temp.refuse($q$select public.ppap_etat_preuves(null)$q$,'42501');
reset role;
set local role authenticated;
select pg_temp.acteur('qualite-a');
select set_config('m064.profil',public.ppap_publier_profil(md5('demo:projet-a')::uuid,3,'Contrat M06.3B',
  (select jsonb_agg(jsonb_build_object('numero',n,'decision',case n when 6 then 'soumettre' else 'non_applicable' end,
    'justification',case when n <> 6 then 'Exemption client' end)) from generate_series(1,18) n))->>'id',true);
select set_config('m064.version',public.ppap_creer(md5('demo:projet-a')::uuid,gen_random_uuid(),'PPAP preuves M06.3B',3)->>'version',true);
select public.ppap_associer_profil(current_setting('m064.version')::uuid,current_setting('m064.profil')::uuid);
select set_config('m064.element',id::text,true) from public.element_ppap where version_id = current_setting('m064.version')::uuid and numero = 6;
select set_config('m064.na',id::text,true) from public.element_ppap where version_id = current_setting('m064.version')::uuid and numero = 5;
select pg_temp.exige(jsonb_array_length(public.ppap_preuves_disponibles(current_setting('m064.element')::uuid,'amdec')) = 1,
  'Seule la version approuvée du même projet doit apparaître');
select pg_temp.refuse($q$select public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('m064:autre-version')::uuid,true,gen_random_uuid())$q$,
  '42501','ppap_access');
select pg_temp.refuse($q$select public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('m064:amdec2')::uuid,true,gen_random_uuid())$q$,
  '23514','ppap_invalid_proof');
select pg_temp.refuse($q$select public.ppap_modifier_preuve(current_setting('m064.na')::uuid,md5('demo:version-amdec')::uuid,true,gen_random_uuid())$q$,
  '23514','ppap_proof_not_applicable');
select pg_temp.acteur('qualite-b');
select pg_temp.refuse($q$select public.ppap_preuves_disponibles(current_setting('m064.element')::uuid)$q$,'42501','ppap_access');
select pg_temp.refuse($q$select public.ppap_etat_preuves(current_setting('m064.version')::uuid)$q$,'42501','ppap_access');
select pg_temp.acteur('operateur-a');
select pg_temp.refuse($q$select public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('demo:version-amdec')::uuid,true,gen_random_uuid())$q$,
  '42501','ppap_access');
select pg_temp.acteur('qualite-a');

select pg_temp.exige((public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('demo:version-amdec')::uuid,true,
  md5('m064:ajout')::uuid)->>'complet')::boolean,'L’ajout doit recalculer la complétude');
select pg_temp.exige(not (public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('demo:version-amdec')::uuid,false,
  md5('m064:retrait')::uuid)->>'complet')::boolean,'Le retrait doit recalculer la complétude');
select pg_temp.exige(not (public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('demo:version-amdec')::uuid,true,
  md5('m064:ajout')::uuid)->>'complet')::boolean,'Un rejeu retardé ne doit pas recréer la preuve');
select pg_temp.refuse($q$select public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('demo:version-amdec')::uuid,true,
  md5('m064:retrait')::uuid)$q$,'40001','ppap_proof_conflict');
select public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('demo:version-amdec')::uuid,true,md5('m064:ajout-2')::uuid);

reset role;
select pg_temp.approuver(md5('m064:amdec2')::uuid);
insert into public.role (id,libelle) values ('m064_ppap','PPAP recette sans AMDEC');
insert into public.role_permission
select 'm064_ppap',id from public.permission where module = 'ppap' and action in ('R','U');
update public.affectation set role_id = 'm064_ppap' where utilisateur_id = md5('demo:operateur-a')::uuid;
set local role authenticated;
select pg_temp.acteur('operateur-a');
select pg_temp.exige(public.ppap_etat_preuves(current_setting('m064.version')::uuid)#>>'{0,etat}' = 'invisible','La preuve ne doit pas être divulguée');
select pg_temp.exige(public.ppap_preuves_disponibles(current_setting('m064.element')::uuid,'amdec') = '[]'::jsonb,'La recherche doit respecter les droits source');
select pg_temp.refuse($q$select public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('m064:amdec2')::uuid,true,gen_random_uuid())$q$,
  '42501','ppap_access');

select pg_temp.acteur('qualite-a');
select pg_temp.exige(public.ppap_etat_preuves(current_setting('m064.version')::uuid)#>>'{0,etat}' = 'obsolete','La preuve obsolète doit rester liée');
select pg_temp.refuse($q$select public.ppap_soumettre(current_setting('m064.version')::uuid)$q$,'23514','ppap_requirements_incomplete');
select pg_temp.refuse($q$select public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('demo:version-amdec')::uuid,true,gen_random_uuid())$q$,
  '23514','ppap_proof_obsolete');
select pg_temp.exige(public.ppap_preuves_disponibles(current_setting('m064.element')::uuid,'amdec')#>>'{0,id}' = md5('m064:amdec2')::uuid::text,
  'La recherche doit proposer la version approuvée la plus récente');
select pg_temp.exige((public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('m064:amdec2')::uuid,true,gen_random_uuid())->>'complet')::boolean,
  'La nouvelle preuve explicite doit lever le blocage');
select public.ppap_psw_enregistrer(current_setting('m064.version')::uuid,0,
  '{"fournisseur":"Recette","site":"A","motif":"Initial","resultats":"Documentés","ecarts":"Aucun","declaration":"Texte non signé"}');
select public.ppap_soumettre(current_setting('m064.version')::uuid);
select pg_temp.refuse($q$select public.ppap_modifier_preuve(current_setting('m064.element')::uuid,md5('m064:amdec2')::uuid,false,gen_random_uuid())$q$,
  '23514','ppap_proof_requires_draft_profile');
reset role;
select pg_temp.approuver(md5('m064:amdec3')::uuid);
update public.version_document set statut = 'publie' where id = md5('m064:amdec3')::uuid;
select pg_temp.exige((select count(*) = 4 from public.audit_log where objet = current_setting('m064.version')
  and action in ('ppap.preuve_ajoutee','ppap.preuve_retiree')), 'Le rejeu ne doit pas dupliquer le journal');
select pg_temp.exige((select count(*) = 2 from coreflow_private.ppap_preuve_soumise where element_id = current_setting('m064.element')::uuid),
  'Le passage à la vérification doit figer les deux états');
set local role authenticated;
select pg_temp.acteur('qualite-a');
select pg_temp.exige((public.ppap_completude(current_setting('m064.version')::uuid)->>'complet')::boolean,'La nouvelle révision source ne doit pas altérer le dossier soumis');
select pg_temp.exige(exists (select 1 from jsonb_to_recordset(public.ppap_etat_preuves(current_setting('m064.version')::uuid))
  x(version_document_id uuid,etat text) where x.version_document_id = md5('m064:amdec2')::uuid and x.etat = 'valide'),
  'La publication de la révision 3 doit conserver la révision 2 et son verdict historique');
select pg_temp.exige(exists (select 1 from jsonb_to_recordset(public.ppap_etat_preuves(current_setting('m064.version')::uuid))
  x(version_document_id uuid,etat text) where x.version_document_id = md5('demo:version-amdec')::uuid and x.etat = 'obsolete'),
  'L’état obsolète doit lui aussi rester figé');

select set_config('m064.profil_plan',public.ppap_publier_profil(md5('demo:projet-a')::uuid,4,'Contrat avec Plan',
  (select jsonb_agg(jsonb_build_object('numero',n,'decision',case n when 7 then 'soumettre' else 'non_applicable' end,
    'justification',case when n <> 7 then 'Exemption client' end)) from generate_series(1,18) n))->>'id',true);
select set_config('m064.version_plan',public.ppap_creer(md5('demo:projet-a')::uuid,gen_random_uuid(),'PPAP élément 7',4)->>'version',true);
select public.ppap_associer_profil(current_setting('m064.version_plan')::uuid,current_setting('m064.profil_plan')::uuid);
select pg_temp.exige(public.ppap_plan7_lire(current_setting('m064.version_plan')::uuid)->>'etat' =
  case when to_regprocedure('coreflow_private.plan_publication_applicable(uuid,timestamp with time zone)') is null
    then 'plan_en_attente' else 'mandat_absent' end, 'Le raccordement doit rester fermé sans contrat ou responsable désigné');
select set_config('m064.element_plan',id::text,true) from public.element_ppap where version_id = current_setting('m064.version_plan')::uuid and numero = 7;
select pg_temp.exige(public.ppap_preuves_disponibles(current_setting('m064.element_plan')::uuid) = '[]'::jsonb,'Le Plan ne doit pas utiliser la recherche générique');
select pg_temp.refuse($q$select public.ppap_modifier_preuve(current_setting('m064.element_plan')::uuid,md5('demo:version-plan')::uuid,true,gen_random_uuid())$q$,
  '23514','ppap_plan_contract_pending');
reset role;
insert into public.preuve_ppap (element_id,version_document_id,projet_id)
values (current_setting('m064.element_plan')::uuid,md5('demo:version-plan')::uuid,md5('demo:projet-a')::uuid);
set local role authenticated;
select pg_temp.acteur('qualite-a');
select pg_temp.exige(public.ppap_etat_preuves(current_setting('m064.version_plan')::uuid)#>>'{0,etat}' = 'plan_en_attente',
  'Un lien Plan historique dans un brouillon ne doit pas suffire');
select pg_temp.refuse($q$select public.ppap_soumettre(current_setting('m064.version_plan')::uuid)$q$,'23514','ppap_requirements_incomplete');
reset role;
select pg_temp.exige(not exists (select 1 from coreflow_private.ppap_preuve_soumise where element_id = current_setting('m064.element_plan')::uuid),
  'Une soumission refusée ne doit laisser aucun état historique');
rollback;
