-- Exécuter après seed.sql, avec le propriétaire local de la base.
-- Lancer avec psql -v ON_ERROR_STOP=1 -f supabase/tests/database/mission_003.sql.
begin;

create function pg_temp.exige(condition boolean, libelle text) returns void
language plpgsql as $$
begin
  if condition is distinct from true then raise exception 'Échec : %', libelle; end if;
end $$;
create function pg_temp.refuse(requete text, attendu text) returns void
language plpgsql as $$
begin
  begin
    execute requete;
  exception when others then
    if sqlstate = attendu then return; end if;
    raise;
  end;
  raise exception 'La requête aurait dû échouer avec SQLSTATE % : %', attendu, requete;
end $$;

select pg_temp.exige((select count(*) = 8 from public.role), 'les huit rôles V0.5');
select pg_temp.exige((select count(*) >= 68 and bool_and(c.relrowsecurity)
  from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','p')), 'Les tables publiques historiques et ajoutées sont protégées par RLS');
select pg_temp.exige((select count(*) = 18 from public.element_ppap), '18 catégories PPAP');
select pg_temp.exige((select count(*) = 1 from public.outbox_evenement where type='alerte_confirmee'), 'outbox transactionnelle');
select pg_temp.exige((select count(*) = 1 from public.qualification_sous_groupe), 'preuve de qualification conservée');
select pg_temp.exige((select count(*) > 0 from public.audit_log), 'journal d’audit alimenté');
select pg_temp.refuse($sql$update public.audit_log set motif = 'réécriture'$sql$, '23514');
select pg_temp.refuse($sql$update public.version_document set instantane = '{}' where statut = 'publie'$sql$, '23514');
select pg_temp.refuse($sql$
  insert into public.structure_amdec (version_id,projet_id,libelle)
  values (md5('demo:version-amdec')::uuid,md5('demo:projet-a')::uuid,'Ajout tardif')
$sql$, '23514');
select pg_temp.refuse($sql$
  insert into public.preuve_ppap (element_id,version_document_id,projet_id)
  values (md5('demo:element-7')::uuid,md5('demo:version-ppap')::uuid,md5('demo:projet-a')::uuid)
$sql$, '23514');
select pg_temp.refuse($sql$
  insert into public.etude_amdec (projet_id,entreprise_id,document_id,type)
  values (md5('demo:projet-a')::uuid,md5('demo:entreprise-a')::uuid,md5('demo:doc-msa')::uuid,'PFMEA')
$sql$, '23514');
select pg_temp.refuse($sql$delete from public.controle_amdec$sql$, '23514');
select pg_temp.refuse($sql$update public.mesure_spc set valeur=0$sql$, '23514');
select pg_temp.refuse($sql$update public.configuration_spc set limites='{}'$sql$, '23514');
select pg_temp.refuse($sql$update public.qualification_sous_groupe set justification='réécriture'$sql$, '23514');
select pg_temp.refuse($sql$
  insert into public.affectation (utilisateur_id,entreprise_id,site_id,projet_id,role_id)
  values (md5('demo:suspendu-a')::uuid,md5('demo:entreprise-a')::uuid,md5('demo:site-a')::uuid,null,'operateur')
$sql$, '23514');
select pg_temp.refuse($sql$
  insert into public.projet (entreprise_id,site_id,produit_id,client,statut)
  values (md5('demo:entreprise-a')::uuid,md5('demo:site-a')::uuid,md5('demo:produit-b')::uuid,'Interdit','actif')
$sql$, '23503');
select pg_temp.refuse($sql$insert into public.heritage_role values ('operateur','qualite')$sql$, '23514');
select pg_temp.refuse($sql$
  insert into public.flux_operation (processus_id,projet_id,operation_source_id,operation_cible_id,type_flux,ordre)
  values (md5('demo:processus')::uuid,md5('demo:projet-a')::uuid,md5('demo:operation')::uuid,md5('demo:operation')::uuid,'sequence',1)
$sql$, '23514');
insert into public.flux_operation (processus_id,projet_id,operation_source_id,operation_cible_id,type_flux,ordre)
values (md5('demo:processus')::uuid,md5('demo:projet-a')::uuid,md5('demo:operation')::uuid,md5('demo:operation')::uuid,'retouche',1);

select pg_temp.exige(coreflow_private.recevoir_operation(md5('demo:sync')::uuid,
  md5('demo:operateur-a')::uuid,md5('demo:projet-a')::uuid,now(),repeat('a',64),'{}') = 'accepte',
  'rejeu identique acquitté');
select pg_temp.exige(coreflow_private.recevoir_operation(md5('demo:sync')::uuid,
  md5('demo:operateur-a')::uuid,md5('demo:projet-a')::uuid,now(),repeat('b',64),'{"mesure":42}') = 'conflit',
  'rejeu différent signalé');
select pg_temp.exige(coreflow_private.recevoir_operation(md5('demo:sync')::uuid,
  md5('demo:operateur-a')::uuid,md5('demo:projet-a')::uuid,now(),repeat('b',64),'{"mesure":42}') = 'conflit',
  'rejeu du même conflit acquitté');
select pg_temp.exige((select count(*) = 1 from public.conflit_sync), 'payload du conflit conservé');
select pg_temp.exige((select count(*) = 1 from public.sous_groupe), 'pas de duplication de mesures');

insert into public.etalonnage (id,instrument_id,date_effet,echeance,certificat,decision)
values (md5('test:etalonnage')::uuid,md5('demo:instrument')::uuid,now()-interval '10 minutes',now()+interval '4 days',
  'certificats/' || md5('demo:site-a')::uuid || '/' || md5('test:etalonnage')::uuid || '/refus.pdf','refuse');
select coreflow_private.recevoir_operation(md5('test:sync')::uuid,md5('demo:operateur-a')::uuid,
  md5('demo:projet-a')::uuid,now(),repeat('c',64),'{}');
insert into public.sous_groupe (id,configuration_id,projet_id,ligne_id,of_id,date_mesure,effectif_inspecte,operation_sync_id)
values (md5('test:groupe')::uuid,md5('demo:config')::uuid,md5('demo:projet-a')::uuid,
  md5('demo:ligne')::uuid,md5('demo:of')::uuid,now(),3,md5('test:sync')::uuid);
select pg_temp.refuse($sql$
  insert into public.qualification_sous_groupe (groupe_id,instrument_id,etalonnage_id,msa_id,decision)
  values (md5('test:groupe')::uuid,md5('demo:instrument')::uuid,md5('demo:etalonnage')::uuid,md5('demo:msa')::uuid,'accepte')
$sql$, '23514');
select pg_temp.refuse('set constraints all immediate', '23514');
select pg_temp.exige((select count(*)=1 from public.qualification_sous_groupe), 'historique encore présent après un refus ultérieur');

insert into public.non_conformite (id,projet_id,site_id,poste_id,description,etat)
values (md5('test:ecart')::uuid,md5('demo:projet-a')::uuid,md5('demo:site-a')::uuid,
  md5('demo:poste')::uuid,'Écart pour la recette','ouvert');
insert into public.piece_jointe (id,non_conformite_id,media,chemin_prive)
values (md5('test:piece')::uuid,md5('test:ecart')::uuid,'photo',
  'pieces/' || md5('demo:projet-a')::uuid || '/' || md5('test:piece')::uuid || '/photo.png');
select pg_temp.refuse($sql$
  update public.piece_jointe set chemin_prive =
    'pieces/' || md5('demo:projet-b')::uuid || '/' || id || '/photo.png'
  where id = md5('test:piece')::uuid
$sql$, '23514');
select pg_temp.refuse($sql$
  insert into public.etalonnage (id,instrument_id,date_effet,echeance,certificat,decision)
  values (md5('test:autre-site')::uuid,md5('demo:instrument')::uuid,now(),now()+interval '1 day',
    'certificats/' || md5('demo:site-b')::uuid || '/' || md5('test:autre-site')::uuid || '/certificat.pdf','accepte')
$sql$, '23514');
insert into storage.objects (bucket_id,name)
select 'coreflow-prive', certificat from public.etalonnage where id = md5('demo:etalonnage')::uuid
union all select 'coreflow-prive', chemin_prive from public.piece_jointe where id = md5('test:piece')::uuid;
insert into public.version_document (id,document_id,projet_id,numero)
values (md5('test:plan-brouillon')::uuid,md5('demo:doc-plan')::uuid,md5('demo:projet-a')::uuid,2);
insert into public.affectation (utilisateur_id,entreprise_id,site_id,role_id)
values (md5('demo:verification-a')::uuid,md5('demo:entreprise-a')::uuid,md5('demo:site-a')::uuid,'qualite');
insert into auth.sessions (id,user_id,created_at,updated_at) values
  (md5('test:session-qualite')::uuid,md5('demo:qualite-a')::uuid,now(),now()),
  (md5('test:session-verification')::uuid,md5('demo:verification-a')::uuid,now(),now());

set local role anon;
select pg_temp.refuse('select * from public.projet', '42501');
reset role;
set local role service_role;
select pg_temp.refuse('delete from public.audit_log', '42501');
select pg_temp.refuse('truncate public.audit_log', '42501');
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub',md5('demo:qualite-a')::uuid::text,true);
select pg_temp.exige((select array_agg(id) = array[md5('demo:projet-a')::uuid] from public.projet),
  'isolation entreprise et projet, y compris sur le même site');
select pg_temp.exige(coreflow_private.autorise(md5('demo:entreprise-a')::uuid,md5('demo:site-a')::uuid,
  md5('demo:projet-a')::uuid,'spc','C'), 'saisie opérationnelle qualité');
select pg_temp.exige(not coreflow_private.autorise(md5('demo:entreprise-a')::uuid,md5('demo:site-b')::uuid,
  md5('demo:projet-a')::uuid,'spc','C'), 'site incorrect refusé');
select pg_temp.refuse($sql$insert into public.affectation (utilisateur_id,entreprise_id,site_id,role_id)
  values (auth.uid(),md5('demo:entreprise-a')::uuid,md5('demo:site-a')::uuid,'admin')$sql$, '42501');
select pg_temp.refuse('select * from public.audit_log', '42501');
select pg_temp.exige((select count(*) = 0 from storage.objects where name like 'pieces/%'),
  'aucun accès direct même pour la qualité du projet');
select pg_temp.exige(public.autoriser_telechargement('piece',md5('test:piece')::uuid) is null,
  'une identité sans session ne suffit pas');
select set_config('request.jwt.claims',jsonb_build_object('session_id',md5('test:session-qualite')::uuid)::text,true);
select pg_temp.exige(public.autoriser_telechargement('piece',md5('test:piece')::uuid) like 'pieces/%',
  'une session active avec la qualité du projet peut demander la pièce jointe');
select set_config('request.jwt.claim.sub',md5('demo:verification-a')::uuid::text,true);
select pg_temp.exige(public.autoriser_telechargement('certificat',md5('demo:etalonnage')::uuid) is null,
  'une session d’un autre compte ne suffit pas');
select set_config('request.jwt.claims',jsonb_build_object('session_id',md5('test:session-verification')::uuid)::text,true);
select pg_temp.exige(public.autoriser_telechargement('certificat',md5('demo:etalonnage')::uuid) like 'certificats/%',
  'la session qualité du site peut demander le certificat');

select set_config('request.jwt.claim.sub',md5('demo:operateur-a')::uuid::text,true);
select pg_temp.exige((select count(*) = 1 from public.ligne_controle), 'opérateur voit le contrôle de son projet');
select pg_temp.exige((select count(*) = 0 from public.version_document where id=md5('test:plan-brouillon')::uuid),
  'opérateur limité aux versions publiées du plan');
select pg_temp.exige((select count(*) = 0 from public.risque), 'opérateur sans accès à l’AMDEC');
select pg_temp.exige((select count(*) = 0 from public.element_ppap), 'opérateur sans accès au PPAP');
select pg_temp.refuse('update public.version_document set statut=''publie''', '42501');

select set_config('request.jwt.claim.sub',md5('demo:atelier-a')::uuid::text,true);
select pg_temp.exige((select count(*) = 1 from public.notification), 'notification du responsable atelier');
select pg_temp.exige(not coreflow_private.autorise(md5('demo:entreprise-a')::uuid,md5('demo:site-a')::uuid,
  md5('demo:projet-a')::uuid,'amdec','V'), 'aucune approbation qualité héritée par l’atelier');

select set_config('request.jwt.claim.sub',md5('demo:suspendu-a')::uuid::text,true);
select pg_temp.exige((select count(*) = 0 from public.projet), 'appartenance suspendue sans accès projet');

select set_config('request.jwt.claim.sub',md5('demo:auditeur-a')::uuid::text,true);
select pg_temp.exige((select array_agg(id) = array[md5('demo:version-amdec')::uuid] from public.version_document),
  'auditeur limité à sa version explicitement partagée');
select pg_temp.exige((select count(*) = 0 from public.risque), 'partage documentaire sans accès au dossier AMDEC');

select set_config('request.jwt.claim.sub',md5('demo:admin-a')::uuid::text,true);
select pg_temp.exige((select count(*) = 7 from public.utilisateur), 'l’administrateur voit les profils de ses membres');
select pg_temp.exige((select count(*) = 0 from public.utilisateur where id = md5('demo:qualite-b')::uuid),
  'l’administrateur ne voit pas les profils d’une autre entreprise');

select set_config('request.jwt.claim.sub',md5('demo:qualite-b')::uuid::text,true);
select pg_temp.exige((select array_agg(id) = array[md5('demo:projet-b')::uuid] from public.projet), 'externe à Atlas');
select pg_temp.exige((select count(*) = 0 from public.version_document), 'aucune version interentreprise');
select pg_temp.exige((select count(*) = 0 from storage.objects where bucket_id='coreflow-prive'), 'aucun certificat interentreprise');
reset role;
rollback;
