begin;

create function pg_temp.exige(ok boolean, message text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception '%',message; end if;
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
    set_config('request.jwt.claims',jsonb_build_object('session_id',md5('m065:'||nom)::uuid)::text,true)
$$;
create function pg_temp.champs() returns jsonb language sql as $$
  select '{"fournisseur":"Fournisseur de recette","site":"Site A","motif":"Soumission initiale","resultats":"Résultats documentés","ecarts":"Aucun déclaré","declaration":"Texte de déclaration sans signature","revision_piece":"R3"}'::jsonb
$$;
create function pg_temp.profil(p_niveau integer, p_exigence integer) returns uuid language sql as $$
  select (public.ppap_publier_profil(md5('demo:projet-a')::uuid,p_niveau,'Contrat PSW '||p_niveau,
    (select jsonb_agg(jsonb_build_object('numero',n,'decision',case when n = p_exigence then 'soumettre' else 'non_applicable' end,
      'justification',case when n <> p_exigence then 'Exemption contractuelle de recette' end)) from generate_series(1,18) n))->>'id')::uuid
$$;

insert into auth.sessions (id,user_id,created_at,updated_at)
select md5('m065:'||nom)::uuid,md5('demo:'||nom)::uuid,now(),now()
from unnest(array['qualite-a','verification-a','atelier-a','operateur-a','qualite-b']) nom;
update public.affectation set role_id='qualite' where utilisateur_id=md5('demo:atelier-a')::uuid;
insert into public.version_document (id,document_id,projet_id,numero)
values (md5('m065:amdec2')::uuid,md5('demo:doc-amdec')::uuid,md5('demo:projet-a')::uuid,2);

set local role anon;
select pg_temp.refuse($q$select public.ppap_psw_lire(null)$q$,'42501');
reset role;
set local role authenticated;
select pg_temp.acteur('qualite-a');
select set_config('m065.profil',pg_temp.profil(3,6)::text,true);
select set_config('m065.version',public.ppap_creer(md5('demo:projet-a')::uuid, gen_random_uuid(),'Dossier PSW',3)->>'version',true);
select pg_temp.refuse($q$select public.ppap_psw_soumettre(current_setting('m065.version')::uuid,0)$q$,'23514','ppap_psw_fields');
select pg_temp.refuse($q$select public.ppap_psw_enregistrer(current_setting('m065.version')::uuid,0,pg_temp.champs()-'declaration')$q$,
  '23514','ppap_psw_fields');
select pg_temp.refuse($q$select public.ppap_psw_enregistrer(current_setting('m065.version')::uuid,0,pg_temp.champs()||'{"signature":true}')$q$,
  '23514','ppap_psw_fields');
select pg_temp.exige(public.ppap_psw_enregistrer(current_setting('m065.version')::uuid,0,pg_temp.champs())->>'revision' = '1','Première préparation absente');
select pg_temp.refuse($q$select public.ppap_psw_enregistrer(current_setting('m065.version')::uuid,0,pg_temp.champs())$q$,
  '40001','ppap_psw_conflict');
select pg_temp.refuse($q$select public.ppap_psw_soumettre(current_setting('m065.version')::uuid,1)$q$,'23514','ppap_requirements_pending');
select public.ppap_associer_profil(current_setting('m065.version')::uuid,current_setting('m065.profil')::uuid);
select pg_temp.refuse($q$select public.ppap_psw_soumettre(current_setting('m065.version')::uuid,1)$q$,'23514','ppap_requirements_incomplete');
select set_config('m065.element',id::text,true) from public.element_ppap where version_id = current_setting('m065.version')::uuid and numero = 6;
select public.ppap_modifier_preuve(current_setting('m065.element')::uuid,md5('demo:version-amdec')::uuid,true,gen_random_uuid());
select pg_temp.acteur('operateur-a');
select pg_temp.refuse($q$select public.ppap_psw_enregistrer(current_setting('m065.version')::uuid,1,pg_temp.champs())$q$,'42501','ppap_access');
select pg_temp.acteur('qualite-b');
select pg_temp.refuse($q$select public.ppap_psw_lire(current_setting('m065.version')::uuid)$q$,'42501','ppap_access');
select pg_temp.refuse($q$select public.ppap_psw_decider(current_setting('m065.version')::uuid,'verification','accepte')$q$,'42501','ppap_access');
reset role;

update public.version_document set statut='verification' where id=md5('m065:amdec2')::uuid;
insert into public.approbation (version_id,utilisateur_id,etape,decision,signature) values
  (md5('m065:amdec2')::uuid,md5('demo:verification-a')::uuid,'verification','accepte','{"recette":true}'),
  (md5('m065:amdec2')::uuid,md5('demo:qualite-a')::uuid,'approbation','accepte','{"recette":true}');
update public.version_document set statut='approuve' where id=md5('m065:amdec2')::uuid;
set local role authenticated;
select pg_temp.acteur('qualite-a');
select pg_temp.refuse($q$select public.ppap_psw_soumettre(current_setting('m065.version')::uuid,1)$q$,'23514','ppap_requirements_incomplete');
select public.ppap_modifier_preuve(current_setting('m065.element')::uuid,md5('m065:amdec2')::uuid,true,gen_random_uuid());
select pg_temp.exige((r->>'statut')='verification' and r->>'profil'=current_setting('m065.profil')
    and jsonb_array_length(r->'preuves')=2 and r#>>'{donnees,revision_piece}'='R3'
    and jsonb_array_length(r->'decisions')=0, 'Instantané exact absent ou décisions inventées')
from public.ppap_psw_soumettre(current_setting('m065.version')::uuid,1) r;
select pg_temp.refuse($q$select public.ppap_psw_enregistrer(current_setting('m065.version')::uuid,1,pg_temp.champs())$q$,
  '23514','ppap_psw_immutable');
select pg_temp.refuse($q$select public.ppap_psw_decider(current_setting('m065.version')::uuid,'verification','accepte')$q$,
  '42501','ppap_psw_separation');
select pg_temp.acteur('verification-a');
select pg_temp.refuse($q$select public.ppap_psw_decider(current_setting('m065.version')::uuid,'approbation','accepte')$q$,'23514','ppap_psw_transition');
select pg_temp.refuse($q$select public.ppap_psw_decider(current_setting('m065.version')::uuid,'verification','refuse','   ')$q$,'23514','ppap_psw_fields');
select pg_temp.exige(public.ppap_psw_decider(current_setting('m065.version')::uuid,'verification','accepte')#>>'{decisions,0,decision}'='accepte',
  'La décision de vérification n’a pas été conservée');
select pg_temp.refuse($q$select public.ppap_psw_decider(current_setting('m065.version')::uuid,'verification','accepte')$q$,'23514','ppap_psw_transition');
select pg_temp.refuse($q$select public.ppap_psw_decider(current_setting('m065.version')::uuid,'approbation','accepte')$q$,'23514','ppap_psw_transition');
select pg_temp.acteur('atelier-a');
select pg_temp.exige(public.ppap_psw_decider(current_setting('m065.version')::uuid,'approbation','accepte')->>'statut'='approuve',
  'L’approbation interne n’a pas avancé la version documentaire');
reset role;
select pg_temp.refuse($q$update public.version_document set statut='publie' where id=current_setting('m065.version')::uuid$q$,
  '23514','ppap_psw_signature_pending');
select pg_temp.refuse($q$update coreflow_private.ppap_psw set donnees='{}' where version_id=current_setting('m065.version')::uuid$q$,
  '23514','ppap_psw_immutable');
select pg_temp.exige((select count(*)=2 and bool_and(signature='null'::jsonb) from public.approbation
  where version_id=current_setting('m065.version')::uuid),'Aucune signature ne doit être enregistrée');
select pg_temp.exige((select count(*)=4 from public.audit_log where objet=current_setting('m065.version')
  and action in ('ppap.psw_enregistre','ppap.psw_fige','ppap.psw_decision_interne')),'Journal PSW incomplet');

set local role authenticated;
select pg_temp.acteur('qualite-a');
select set_config('m065.revision',public.ppap_psw_reviser(current_setting('m065.version')::uuid)::text,true);
select pg_temp.refuse($q$select public.ppap_psw_reviser(current_setting('m065.version')::uuid)$q$,'40001','ppap_psw_not_current');
select pg_temp.exige(public.ppap_completude(current_setting('m065.revision')::uuid) is null
  and public.ppap_psw_lire(current_setting('m065.revision')::uuid)#>>'{identification,numero}'='2'
  and public.ppap_psw_lire(current_setting('m065.version')::uuid)->>'statut'='approuve', 'La révision a altéré l’historique');

select public.ppap_associer_profil(current_setting('m065.revision')::uuid,current_setting('m065.profil')::uuid);
select set_config('m065.el_revision',id::text,true) from public.element_ppap where version_id=current_setting('m065.revision')::uuid and numero=6;
select public.ppap_modifier_preuve(current_setting('m065.el_revision')::uuid,md5('m065:amdec2')::uuid,true,gen_random_uuid());
select public.ppap_psw_soumettre(current_setting('m065.revision')::uuid,1);
select pg_temp.acteur('verification-a');
select public.ppap_psw_decider(current_setting('m065.revision')::uuid,'verification','refuse','Écart de recette');
select pg_temp.exige(public.ppap_psw_lire(current_setting('m065.revision')::uuid)#>>'{decisions,0,motif}'='Écart de recette',
  'Le motif de refus doit être consultable');
select pg_temp.acteur('qualite-a');
select pg_temp.exige(public.ppap_psw_reviser(current_setting('m065.revision')::uuid) is not null,'Un refus doit ouvrir une nouvelle version');

select set_config('m065.profil_plan',pg_temp.profil(4,7)::text,true);
select set_config('m065.version_plan',public.ppap_creer(md5('demo:projet-a')::uuid,gen_random_uuid(),'PSW avec Plan',4)->>'version',true);
select public.ppap_associer_profil(current_setting('m065.version_plan')::uuid,current_setting('m065.profil_plan')::uuid);
select public.ppap_psw_enregistrer(current_setting('m065.version_plan')::uuid,0,pg_temp.champs());
select pg_temp.refuse($q$select public.ppap_psw_soumettre(current_setting('m065.version_plan')::uuid,1)$q$,'23514','ppap_requirements_incomplete');

select set_config('m065.profil_psw',pg_temp.profil(5,18)::text,true);
select set_config('m065.version_psw',public.ppap_creer(md5('demo:projet-a')::uuid,gen_random_uuid(),'PSW contractuel',5)->>'version',true);
select public.ppap_associer_profil(current_setting('m065.version_psw')::uuid,current_setting('m065.profil_psw')::uuid);
select public.ppap_psw_enregistrer(current_setting('m065.version_psw')::uuid,0,pg_temp.champs());
select set_config('m065.el_psw',id::text,true) from public.element_ppap where version_id=current_setting('m065.version_psw')::uuid and numero=18;
select pg_temp.exige(public.ppap_preuves_disponibles(current_setting('m065.el_psw')::uuid)='[]'::jsonb,
  'Un autre document ne peut pas remplacer un PSW signé');
select pg_temp.refuse($q$select public.ppap_psw_soumettre(current_setting('m065.version_psw')::uuid,1)$q$,'23514','ppap_requirements_incomplete');

rollback;
