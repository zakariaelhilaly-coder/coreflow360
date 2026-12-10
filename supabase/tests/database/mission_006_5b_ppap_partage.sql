begin;

create function pg_temp.exige(ok boolean, label text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception '%',label; end if;
end $$;
create function pg_temp.refuse(requete text, code text, motif text default null) returns void language plpgsql as $$
begin
  execute requete;
  raise exception 'Requête acceptée à tort';
exception when others then
  if sqlstate <> code or (motif is not null and sqlerrm <> motif) then raise; end if;
end $$;
create function pg_temp.acteur(nom text) returns void language sql as $$
  select set_config('request.jwt.claim.sub',md5('demo:'||nom)::uuid::text,true),
    set_config('request.jwt.claims',jsonb_build_object('session_id',md5('m065b:'||nom)::uuid)::text,true)
$$;
create function pg_temp.choix() returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('categorie',6,'version',md5('demo:version-amdec')::uuid))
$$;

insert into auth.sessions (id,user_id,created_at,updated_at)
select md5('m065b:'||nom)::uuid,md5('demo:'||nom)::uuid,now(),now()
from unnest(array['qualite-a','qualite-b','auditeur-a','operateur-a']) nom;
insert into public.affectation(utilisateur_id,entreprise_id,site_id,projet_id,role_id)
select md5('demo:auditeur-a')::uuid,entreprise_id,site_id,id,'auditeur' from public.projet where id=md5('demo:projet-a')::uuid;
select set_config('m065b.grants',(select count(*)::text from public.partage_document),true);
select set_config('m065b.expiration',(now()+interval '2 days')::text,true);

set local role anon;
select pg_temp.refuse($q$select public.ppap_partages_lire(null)$q$,'42501');
reset role;
set local role authenticated;
select pg_temp.acteur('qualite-a');
select set_config('m065b.version',public.ppap_creer(md5('demo:projet-a')::uuid,gen_random_uuid(),'Préparation client',3)->>'version',true);
select pg_temp.exige(public.ppap_partages_lire(current_setting('m065b.version')::uuid)->>'preparable'='false',
  'Un dossier incomplet ne doit pas être préparable');
select pg_temp.refuse($q$select public.ppap_partage_preparer(current_setting('m065b.version')::uuid,
  md5('demo:auditeur-a')::uuid,current_setting('m065b.expiration')::timestamptz,pg_temp.choix(),gen_random_uuid())$q$,
  '23514','ppap_share_not_ready');
select set_config('m065b.profil',public.ppap_publier_profil(md5('demo:projet-a')::uuid,3,'Contrat préparation client',
  (select jsonb_agg(jsonb_build_object('numero',n,'decision',case when n=6 then 'soumettre' when n=1 then 'conserver' else 'non_applicable' end,
    'justification',case when n not in (6,1) then 'Exemption synthétique' end)) from generate_series(1,18) n))->>'id',true);
select public.ppap_associer_profil(current_setting('m065b.version')::uuid,current_setting('m065b.profil')::uuid);
select public.ppap_modifier_preuve(id,md5(case when numero=6 then 'demo:version-amdec' else 'demo:version-msa' end)::uuid,true,gen_random_uuid())
from public.element_ppap where version_id=current_setting('m065b.version')::uuid and numero in (1,6);
select public.ppap_psw_enregistrer(current_setting('m065b.version')::uuid,0,
  '{"fournisseur":"Recette","site":"A","motif":"Initial","resultats":"Documentés","ecarts":"Aucun","declaration":"Texte non signé"}');
select public.ppap_soumettre(current_setting('m065b.version')::uuid);
select pg_temp.exige(jsonb_array_length(r->'destinataires')=1 and r#>>'{destinataires,0,id}'=md5('demo:auditeur-a')::uuid::text
  and jsonb_array_length(r->'candidats')=1 and r#>>'{candidats,0,version}'=md5('demo:version-amdec')::uuid::text,
  'L’inventaire doit exclure les pièces à conserver et les destinataires hors périmètre')
from public.ppap_partages_lire(current_setting('m065b.version')::uuid) r;
select pg_temp.refuse($q$select public.ppap_partage_preparer(current_setting('m065b.version')::uuid,
  md5('demo:qualite-a')::uuid,current_setting('m065b.expiration')::timestamptz,pg_temp.choix(),gen_random_uuid())$q$,'42501','ppap_share_recipient');
select pg_temp.refuse($q$select public.ppap_partage_preparer(current_setting('m065b.version')::uuid,
  md5('demo:auditeur-a')::uuid,now()-interval '1 hour',pg_temp.choix(),gen_random_uuid())$q$,'23514','ppap_share_invalid');
select pg_temp.refuse($q$select public.ppap_partage_preparer(current_setting('m065b.version')::uuid,
  md5('demo:auditeur-a')::uuid,current_setting('m065b.expiration')::timestamptz,
  jsonb_build_array(jsonb_build_object('categorie',1,'version',md5('demo:version-msa')::uuid)),gen_random_uuid())$q$,
  '42501','ppap_share_evidence');
select pg_temp.refuse($q$select public.ppap_partage_preparer(current_setting('m065b.version')::uuid,
  md5('demo:auditeur-a')::uuid,current_setting('m065b.expiration')::timestamptz,
  pg_temp.choix()||pg_temp.choix(),gen_random_uuid())$q$,'23514','ppap_share_invalid');
select set_config('m065b.partage',public.ppap_partage_preparer(current_setting('m065b.version')::uuid,
  md5('demo:auditeur-a')::uuid,current_setting('m065b.expiration')::timestamptz,pg_temp.choix(),md5('m065b:demande')::uuid)::text,true);
select pg_temp.exige(public.ppap_partage_preparer(current_setting('m065b.version')::uuid,
  md5('demo:auditeur-a')::uuid,current_setting('m065b.expiration')::timestamptz,pg_temp.choix(),md5('m065b:demande')::uuid)::text
  =current_setting('m065b.partage'),'Le rejeu doit conserver l’UUID exact');
select pg_temp.refuse($q$select public.ppap_partage_preparer(current_setting('m065b.version')::uuid,
  md5('demo:auditeur-a')::uuid,now()+interval '3 days',pg_temp.choix(),md5('m065b:demande')::uuid)$q$,'40001','ppap_share_conflict');
select pg_temp.exige(r#>>'{partages,0,etat}'='preparation' and r#>>'{partages,0,version}'=current_setting('m065b.version')
  and jsonb_array_length(r#>'{partages,0,manifeste}')=1 and jsonb_array_length(r->'decisions')=0,'État ou manifeste incorrect')
from public.ppap_partages_lire(current_setting('m065b.version')::uuid) r;
select pg_temp.acteur('auditeur-a');
select pg_temp.refuse($q$select public.ppap_partages_lire(current_setting('m065b.version')::uuid)$q$,'42501','ppap_share_access');
select pg_temp.refuse($q$select * from coreflow_private.ppap_decision_client$q$,'42501');
select pg_temp.acteur('qualite-b');
select pg_temp.refuse($q$select public.ppap_partages_lire(current_setting('m065b.version')::uuid)$q$,'42501','ppap_access');
select pg_temp.acteur('operateur-a');
select pg_temp.refuse($q$select public.ppap_partage_revoquer(current_setting('m065b.partage')::uuid,'Motif')$q$,'42501','ppap_access');
reset role;

select pg_temp.exige((select count(*)::text from public.partage_document)=current_setting('m065b.grants'),
  'La préparation ne doit accorder aucun droit documentaire, même au destinataire');
select pg_temp.refuse($q$update coreflow_private.ppap_partage_client set manifeste='[]' where id=current_setting('m065b.partage')::uuid$q$,
  '23514','ppap_share_immutable');
select pg_temp.refuse($q$insert into coreflow_private.ppap_decision_client(partage_id,version_id,projet_id,acteur_id,decision)
  select id,version_id,projet_id,destinataire_id,'Décision hors contrat' from coreflow_private.ppap_partage_client
  where id=current_setting('m065b.partage')::uuid$q$,'23514','ppap_client_mandate_pending');
insert into coreflow_private.ppap_partage_client(version_id,projet_id,destinataire_id,cree_par,demande,cree_le,expiration,manifeste)
select version_id,projet_id,destinataire_id,cree_par,gen_random_uuid(),now()-interval '2 days',now()-interval '1 day',manifeste
from coreflow_private.ppap_partage_client where id=current_setting('m065b.partage')::uuid;
update public.membre_entreprise set statut='suspendu' where utilisateur_id=md5('demo:auditeur-a')::uuid;
delete from public.role_permission where role_id='qualite' and permission_id in (
  select id from public.permission where module='amdec' and action='R');
set local role authenticated;
select pg_temp.acteur('qualite-a');
select pg_temp.exige(r#>>'{partages,1,etat}'='expire' and r#>>'{partages,0,destinataire_actif}'='false'
  and r#>'{partages,0,manifeste,0}'='{"categorie":6,"visible":false}'::jsonb, 'Expiration, révocation des droits ou masquage incorrect')
from public.ppap_partages_lire(current_setting('m065b.version')::uuid) r;
select public.ppap_partage_revoquer(current_setting('m065b.partage')::uuid,'Annulation interne');
select public.ppap_partage_revoquer(current_setting('m065b.partage')::uuid,'Annulation interne');
select pg_temp.exige(public.ppap_partages_lire(current_setting('m065b.version')::uuid)#>>'{partages,0,etat}'='revoque',
  'État révoqué absent');
reset role;
select pg_temp.exige((select count(*)=2 from public.audit_log where objet=current_setting('m065b.partage')
  and action in ('ppap.partage_prepare','ppap.partage_revoque')), 'Audit absent ou dupliqué');
rollback;
