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
    set_config('request.jwt.claims',jsonb_build_object('session_id',md5('m065a:'||nom)::uuid)::text,true)
$$;
create function pg_temp.fiche() returns jsonb language sql as $$
  select jsonb_build_object('form1','{"ppapFaiReport":"FAI-01","ppapSupplier":"Fournisseur A","ppapFaiResponsibility":"Contrôleur A"}'::jsonb,
    'form2',jsonb_build_array(
      jsonb_build_object('id',md5('m065a:mat')::uuid,'values','{"category":"ppapFaiMaterial","ppapFaiItem":"Matière A"}'::jsonb,
        'preuve',md5('demo:version-amdec')::uuid),
      jsonb_build_object('id',md5('m065a:essai')::uuid,'values','{"category":"ppapFaiFunctionalTest","ppapFaiItem":"Essai B"}'::jsonb)),
    'form3',jsonb_build_array(
      jsonb_build_object('id',md5('m065a:car')::uuid,'values',
        '{"ppapFaiCharacteristic":"Diamètre","ppapFaiSpecification":"Plan A","ppapFaiTolerance":"±0,05","ppapFaiMeasured":"12,01","ppapFaiUnit":"mm"}'::jsonb,
        'caracteristique',(select caracteristique_id from public.revision_caracteristique where id=md5('demo:revision')::uuid),
        'revision_caracteristique',md5('demo:revision')::uuid),
      jsonb_build_object('id',md5('m065a:car2')::uuid,'values',
        '{"ppapFaiCharacteristic":"Aspect","ppapFaiSpecification":"Visuel","ppapFaiMeasured":"Conforme"}'::jsonb)));
$$;

insert into auth.sessions (id,user_id,created_at,updated_at)
select md5('m065a:'||nom)::uuid,md5('demo:'||nom)::uuid,now(),now()
from unnest(array['qualite-a','verification-a','qualite-b','operateur-a']) nom;
insert into public.document(id,projet_id,type,libelle)
values (md5('m065a:autre-doc')::uuid,md5('demo:projet-c')::uuid,'amdec','Document d’un autre projet');
insert into public.version_document(id,document_id,projet_id,numero)
values (md5('m065a:autre-version')::uuid,md5('m065a:autre-doc')::uuid,md5('demo:projet-c')::uuid,1);

set local role anon;
select pg_temp.refuse($q$select public.ppap_fai_lire(null)$q$,'42501');
reset role;
set local role authenticated;
select pg_temp.acteur('qualite-a');
select set_config('m065a.version',public.ppap_creer(md5('demo:projet-a')::uuid,gen_random_uuid(),'FAI de recette',3)->>'version',true);
select pg_temp.exige(public.ppap_fai_lire(current_setting('m065a.version')::uuid)->>'revision'='0','Un brouillon ne doit pas inventer de données');
select pg_temp.refuse($q$select public.ppap_fai_enregistrer(current_setting('m065a.version')::uuid,0,gen_random_uuid(),pg_temp.fiche()-'form1')$q$,
  '23514','ppap_fai_invalid');
select pg_temp.refuse($q$select public.ppap_fai_enregistrer(current_setting('m065a.version')::uuid,0,gen_random_uuid(),
  jsonb_set(pg_temp.fiche(),'{form3,0,caracteristique}',to_jsonb(gen_random_uuid())))$q$,'23514','ppap_fai_characteristic');
select pg_temp.refuse($q$select public.ppap_fai_enregistrer(current_setting('m065a.version')::uuid,0,gen_random_uuid(),
  jsonb_set(pg_temp.fiche(),'{form2,0,preuve}',to_jsonb(md5('m065a:autre-version')::uuid)))$q$,'42501','ppap_fai_proof');
select pg_temp.refuse($q$select public.ppap_fai_enregistrer(current_setting('m065a.version')::uuid,0,gen_random_uuid(),
  jsonb_set(pg_temp.fiche(),'{form2,0,values,ppapFaiItem}','12'))$q$,'23514','ppap_fai_invalid');

select pg_temp.exige((r->>'revision')='1' and r->'donnees'=pg_temp.fiche(),'La fiche exacte doit être relue après écriture')
from public.ppap_fai_enregistrer(current_setting('m065a.version')::uuid,0,md5('m065a:premier')::uuid,pg_temp.fiche()) r;
select pg_temp.exige(public.ppap_fai_enregistrer(current_setting('m065a.version')::uuid,0,
  md5('m065a:premier')::uuid,pg_temp.fiche())->>'revision'='1','Le rejeu ne doit pas augmenter la révision');
select pg_temp.refuse($q$select public.ppap_fai_enregistrer(current_setting('m065a.version')::uuid,0,gen_random_uuid(),pg_temp.fiche())$q$,
  '40001','ppap_fai_conflict');
select pg_temp.refuse($q$select public.ppap_fai_enregistrer(current_setting('m065a.version')::uuid,0,
  md5('m065a:premier')::uuid,jsonb_set(pg_temp.fiche(),'{form1,ppapFaiReport}','"Autre rapport"'))$q$,'40001','ppap_fai_conflict');
select pg_temp.exige((r->>'revision')='2' and jsonb_array_length(r#>'{donnees,form2}')=1
  and r#>>'{donnees,form3,0,values,ppapFaiMeasured}'='12,02' and r#>>'{donnees,form3,0,id}'=md5('m065a:car')::uuid::text,
  'Retrait et modification doivent conserver l’identité de la ligne restante')
from public.ppap_fai_enregistrer(current_setting('m065a.version')::uuid,1,gen_random_uuid(),
  jsonb_set(jsonb_set(pg_temp.fiche(),'{form2}',(pg_temp.fiche()->'form2')-1),'{form3,0,values,ppapFaiMeasured}','"12,02"')) r;

select pg_temp.acteur('qualite-b');
select pg_temp.refuse($q$select public.ppap_fai_lire(current_setting('m065a.version')::uuid)$q$,'42501','ppap_access');
select pg_temp.acteur('operateur-a');
select pg_temp.refuse($q$select public.ppap_fai_enregistrer(current_setting('m065a.version')::uuid,2,gen_random_uuid(),pg_temp.fiche())$q$,'42501','ppap_access');
reset role;
update public.membre_entreprise set statut='suspendu' where utilisateur_id=md5('demo:verification-a')::uuid;
set local role authenticated;
select pg_temp.acteur('verification-a');
select pg_temp.refuse($q$select public.ppap_fai_lire(current_setting('m065a.version')::uuid)$q$,'42501','ppap_access');
select pg_temp.acteur('qualite-a');
select set_config('m065a.profil',public.ppap_publier_profil(md5('demo:projet-a')::uuid,3,'Contrat FAI',
  (select jsonb_agg(jsonb_build_object('numero',n,'decision',case when n=6 then 'soumettre' else 'non_applicable' end,
    'justification',case when n<>6 then 'Exemption synthétique' end)) from generate_series(1,18) n))->>'id',true);
select public.ppap_associer_profil(current_setting('m065a.version')::uuid,current_setting('m065a.profil')::uuid);
select public.ppap_psw_enregistrer(current_setting('m065a.version')::uuid,0,
  '{"fournisseur":"Recette","site":"A","motif":"Initial","resultats":"Documentés","ecarts":"Aucun","declaration":"Texte non signé"}');
select pg_temp.refuse($q$select public.ppap_soumettre(current_setting('m065a.version')::uuid)$q$,'23514','ppap_requirements_incomplete');
select public.ppap_modifier_preuve(id,md5('demo:version-amdec')::uuid,true,gen_random_uuid())
from public.element_ppap where version_id=current_setting('m065a.version')::uuid and numero=6;
select public.ppap_soumettre(current_setting('m065a.version')::uuid);
select pg_temp.refuse($q$select public.ppap_fai_enregistrer(current_setting('m065a.version')::uuid,2,gen_random_uuid(),pg_temp.fiche())$q$,
  '23514','ppap_fai_immutable');
select pg_temp.exige(public.ppap_fai_lire(current_setting('m065a.version')::uuid)->>'editable'='false','Le FAI soumis doit être consultable');
reset role;
select pg_temp.refuse($q$update coreflow_private.ppap_fai set donnees='{}' where version_id=current_setting('m065a.version')::uuid$q$,
  '23514','ppap_fai_immutable');
select pg_temp.exige((select count(*)=2 from public.audit_log where action='ppap.fai_enregistre' and objet=current_setting('m065a.version')),
  'L’audit doit correspondre aux mutations effectives');
insert into public.version_document (document_id,projet_id,numero)
select document_id,projet_id,2 from public.version_document where id=current_setting('m065a.version')::uuid;
set local role authenticated;
select pg_temp.acteur('qualite-a');
select pg_temp.exige(public.ppap_fai_lire(v.id)->>'revision'='0','Une correction ne doit pas recopier les résultats historiques')
from public.version_document v join public.version_document o on o.document_id=v.document_id
where o.id=current_setting('m065a.version')::uuid and v.numero=2;
select pg_temp.exige(public.ppap_fai_lire(current_setting('m065a.version')::uuid)#>>'{donnees,form3,0,values,ppapFaiMeasured}'='12,02',
  'Le FAI historique doit conserver ses mesures exactes');
rollback;
