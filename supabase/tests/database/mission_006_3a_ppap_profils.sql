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
    set_config('request.jwt.claims', jsonb_build_object('session_id', md5('m063:' || nom)::uuid)::text, true)
$$;
create function pg_temp.exigences() returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('numero',n, 'decision',case n when 1 then 'soumettre' when 6 then 'conserver' else 'non_applicable' end,
    'justification', case when n not in (1,6) then 'Exemption écrite du client' end,
    'attendu', case when n = 1 then 'Référence spécifique du contrat client' end) order by n)
  from generate_series(1,18) n;
$$;

insert into auth.sessions (id,user_id,created_at,updated_at)
select md5('m063:' || nom)::uuid, md5('demo:' || nom)::uuid, now(), now()
from unnest(array['qualite-a','operateur-a','qualite-b','suspendu-a']) nom;
insert into public.site (id,entreprise_id,code,nom)
select md5('m063:site')::uuid, entreprise_id, 'M063', 'Autre site' from public.projet where id = md5('demo:projet-a')::uuid;
insert into public.projet (id,entreprise_id,site_id,produit_id,client,statut)
select md5('m063:autre-site')::uuid, entreprise_id, md5('m063:site')::uuid, produit_id, client, statut
from public.projet where id = md5('demo:projet-a')::uuid;

set local role anon;
select pg_temp.refuse($q$select public.ppap_profils(null, 1)$q$,'42501');
reset role;
set local role authenticated;
select pg_temp.acteur('qualite-a');
select pg_temp.refuse($q$select * from coreflow_private.ppap_profil_client$q$,'42501');
select pg_temp.refuse($q$select public.ppap_publier_profil(md5('demo:projet-a')::uuid,0,'Contrat',pg_temp.exigences())$q$,
  '23514','ppap_invalid_profile');
select pg_temp.refuse($q$select public.ppap_publier_profil(md5('demo:projet-a')::uuid,1,'Contrat',jsonb_set(pg_temp.exigences(),'{1,justification}','"   "'))$q$,
  '23514','ppap_invalid_requirements');
select pg_temp.refuse($q$select public.ppap_publier_profil(md5('demo:projet-a')::uuid,1,'Contrat',jsonb_set(pg_temp.exigences(),'{1,numero}','1'))$q$,
  '23514','ppap_invalid_requirements');
select pg_temp.refuse($q$select public.ppap_publier_profil(md5('demo:projet-a')::uuid,1,'Contrat',pg_temp.exigences()-17)$q$,
  '23514','ppap_invalid_requirements');
select pg_temp.refuse(format('select public.ppap_profils(%L,3)', md5(projet)::uuid),'42501','ppap_access')
from unnest(array['demo:projet-b','demo:projet-c','m063:autre-site']) projet;

select pg_temp.exige((p->>'niveau')::int = n and (p->>'version')::int = 1 and jsonb_array_length(p->'exigences') = 18,
  'Un niveau ou un catalogue a été mal publié')
from generate_series(1,5) n
cross join lateral public.ppap_publier_profil(md5('demo:projet-a')::uuid,n,'Contrat exact ' || n,pg_temp.exigences()) p;
select set_config('m063.v1',public.ppap_profils(md5('demo:projet-a')::uuid,3)#>>'{profils,0,id}',true);
select set_config('m063.v5',public.ppap_profils(md5('demo:projet-a')::uuid,5)#>>'{profils,0,id}',true);
select set_config('m063.dossier',public.ppap_creer(md5('demo:projet-a')::uuid,gen_random_uuid(),'PPAP M06.3A',3)::text,true);
select set_config('m063.version',current_setting('m063.dossier')::jsonb->>'version',true);
select pg_temp.exige(public.ppap_completude(current_setting('m063.version')::uuid) is null,'Le brouillon ne possède pas encore de profil');
select pg_temp.refuse($q$select public.ppap_soumettre(current_setting('m063.version')::uuid)$q$,'23514','ppap_requirements_pending');
select pg_temp.refuse($q$select public.ppap_associer_profil(current_setting('m063.version')::uuid,current_setting('m063.v5')::uuid)$q$,'23514','ppap_profile_not_applicable');
select public.ppap_associer_profil(current_setting('m063.version')::uuid,current_setting('m063.v1')::uuid);
select public.ppap_associer_profil(current_setting('m063.version')::uuid,current_setting('m063.v1')::uuid);
select pg_temp.exige((s->>'attendus')::int = 2 and (s->>'satisfaits')::int = 0 and not (s->>'complet')::boolean
  and s#>>'{profil,exigences,0,attendu}' = 'Référence spécifique du contrat client', 'Complétude ou exigence contractuelle incorrecte')
from public.ppap_completude(current_setting('m063.version')::uuid) s;
select pg_temp.refuse($q$select public.ppap_soumettre(current_setting('m063.version')::uuid)$q$,'23514','ppap_requirements_incomplete');

select pg_temp.acteur('qualite-b');
select pg_temp.refuse($q$select public.ppap_completude(current_setting('m063.version')::uuid)$q$,'42501','ppap_access');
select pg_temp.refuse($q$select public.ppap_associer_profil(current_setting('m063.version')::uuid,current_setting('m063.v1')::uuid)$q$,'42501','ppap_access');
select set_config('m063.profil_b',public.ppap_publier_profil(md5('demo:projet-b')::uuid,3,'Contrat B',pg_temp.exigences())->>'id',true);
select pg_temp.acteur('operateur-a');
select pg_temp.refuse($q$select public.ppap_publier_profil(md5('demo:projet-a')::uuid,3,'Contrat',pg_temp.exigences())$q$,'42501','ppap_access');
select pg_temp.acteur('suspendu-a');
select pg_temp.refuse($q$select public.ppap_profils(md5('demo:projet-a')::uuid,3)$q$,'42501','ppap_access');
select pg_temp.acteur('qualite-a');
select set_config('m063.autre_version',public.ppap_creer(md5('demo:projet-a')::uuid,gen_random_uuid(),'Autre PPAP M06.3A',3)->>'version',true);
select pg_temp.refuse($q$select public.ppap_associer_profil(current_setting('m063.autre_version')::uuid,current_setting('m063.profil_b')::uuid)$q$,'23514','ppap_profile_not_applicable');
reset role;

-- La recette fournit des références à des documents opérationnels approuvés de la graine.
insert into public.preuve_ppap (element_id,version_document_id,projet_id)
select e.id,md5('demo:version-amdec')::uuid,e.projet_id
from public.element_ppap e where e.version_id = current_setting('m063.version')::uuid and e.numero = 6;
set local role authenticated;
select pg_temp.acteur('qualite-a');
select pg_temp.exige((s->>'satisfaits')::int = 1 and not (s->>'complet')::boolean,'Une preuve à conserver doit compter, mais ne suffit pas')
from public.ppap_completude(current_setting('m063.version')::uuid) s;
reset role;
insert into public.preuve_ppap (element_id,version_document_id,projet_id)
select e.id,md5('demo:version-msa')::uuid,e.projet_id
from public.element_ppap e where e.version_id = current_setting('m063.version')::uuid and e.numero = 1;

set local role authenticated;
select pg_temp.acteur('qualite-a');
select pg_temp.exige((s->>'complet')::boolean and (s->>'satisfaits')::int = 2,'Le dossier avec les deux preuves n’est pas complet')
from public.ppap_completude(current_setting('m063.version')::uuid) s;
-- M06.4 ajoute une préparation PSW au passage dans le même workflow.
select pg_temp.refuse($q$select public.ppap_soumettre(current_setting('m063.version')::uuid)$q$,'23514','ppap_psw_fields');
select public.ppap_psw_enregistrer(current_setting('m063.version')::uuid,0,
  '{"fournisseur":"Recette","site":"A","motif":"Initial","resultats":"Documentés","ecarts":"Aucun","declaration":"Texte non signé"}');
select public.ppap_soumettre(current_setting('m063.version')::uuid);
select public.ppap_soumettre(current_setting('m063.version')::uuid);
select set_config('m063.v2',public.ppap_publier_profil(md5('demo:projet-a')::uuid,3,'Contrat modifié',
  jsonb_set(pg_temp.exigences(),'{0,decision}','"conserver"'),current_setting('m063.v1')::uuid)->>'id',true);
select pg_temp.refuse($q$select public.ppap_publier_profil(md5('demo:projet-a')::uuid,3,'Version écrasée',pg_temp.exigences(),current_setting('m063.v1')::uuid)$q$,
  '40001','ppap_profile_conflict');
select pg_temp.refuse($q$select public.ppap_associer_profil(current_setting('m063.version')::uuid,current_setting('m063.v2')::uuid)$q$,
  '23514','ppap_profile_immutable');
select pg_temp.exige((s->'profil'->>'id') = current_setting('m063.v1') and s#>>'{profil,exigences,0,decision}' = 'soumettre'
  and (s->>'complet')::boolean,'La nouvelle version du profil a altéré le dossier soumis')
from public.ppap_completude(current_setting('m063.version')::uuid) s;
select pg_temp.exige((select statut = 'verification' from public.version_document where id = current_setting('m063.version')::uuid),
  'Le dossier complet n’a pas été soumis à vérification');
reset role;
select pg_temp.refuse($q$update coreflow_private.ppap_profil_client set contrat = 'Altération' where id = current_setting('m063.v1')::uuid$q$,
  '23514','ppap_profile_immutable');
select pg_temp.refuse($q$delete from public.preuve_ppap where element_id in
  (select id from public.element_ppap where version_id = current_setting('m063.version')::uuid)$q$,'23514');
select pg_temp.exige((select count(*) = 2 from public.audit_log where objet = current_setting('m063.version')
  and action in ('ppap.profil_associe','ppap.soumission_verification')), 'Audit absent ou dupliqué');

rollback;
