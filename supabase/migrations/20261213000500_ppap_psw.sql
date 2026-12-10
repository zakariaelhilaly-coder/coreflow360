-- M06.4 · PPAP-03 / S06. Les décisions internes ne sont pas des signatures.
begin;

create table coreflow_private.ppap_psw (
  version_id uuid primary key,
  projet_id uuid not null,
  parent_id uuid,
  revision integer not null check (revision > 0),
  identification jsonb not null,
  donnees jsonb not null,
  instantane jsonb,
  foreign key (version_id,projet_id) references public.version_document (id,projet_id),
  foreign key (parent_id,projet_id) references public.version_document (id,projet_id)
);
alter table coreflow_private.ppap_psw enable row level security;
revoke all on coreflow_private.ppap_psw from public, anon, authenticated, service_role;

create function coreflow_private.ppap_figer_psw() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' or (tg_op = 'UPDATE' and old.instantane is not null) or not exists (
    select 1 from public.version_document v where v.id = new.version_id and v.statut = 'brouillon'
  ) then raise exception 'ppap_psw_immutable' using errcode = '23514'; end if;
  return new;
end $$;
create trigger ppap_figer_psw before insert or update or delete on coreflow_private.ppap_psw
for each row execute function coreflow_private.ppap_figer_psw();

create function coreflow_private.ppap_psw_champs(p_donnees jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare
  resultat jsonb;
  obligatoires text[] := array['fournisseur','site','motif','resultats','ecarts','declaration'];
  champs text[] := obligatoires || array['revision_piece','commentaires'];
begin
  if jsonb_typeof(p_donnees) is distinct from 'object' then
    raise exception 'ppap_psw_fields' using errcode = '23514';
  end if;
  if exists (
    select 1 from unnest(champs) c
    where (c = any(obligatoires) and (jsonb_typeof(p_donnees->c) is distinct from 'string'
      or coalesce(p_donnees->>c,'') !~ '[^[:space:]]'))
      or (p_donnees ? c and jsonb_typeof(p_donnees->c) <> 'string')
      or length(p_donnees->>c) > case when c in ('fournisseur','site','revision_piece') then 160 else 4000 end
  ) or p_donnees - champs <> '{}'::jsonb then
    raise exception 'ppap_psw_fields' using errcode = '23514';
  end if;
  select jsonb_object_agg(c,btrim(coalesce(p_donnees->>c,''))) into resultat from unnest(champs) c;
  return resultat;
end $$;

create function coreflow_private.ppap_psw_identification(p_version uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('reference',d.libelle,'piece',prod.reference,'designation',prod.designation,
    'client',p.client,'niveau',f.niveau,'dossier',f.id,'numero',v.numero)
  from public.version_document v join public.dossier_ppap f on f.document_id = v.document_id
  join public.document d on d.id = v.document_id join public.projet p on p.id = v.projet_id
  join public.produit prod on prod.id = p.produit_id and prod.entreprise_id = p.entreprise_id
  where v.id = p_version and d.libelle ~ '[^[:space:]]'
    and prod.reference ~ '[^[:space:]]' and prod.designation ~ '[^[:space:]]' and p.client ~ '[^[:space:]]';
$$;

-- Une rubrique PSW obligatoire ne peut pas être satisfaite par un autre document générique.
create or replace function coreflow_private.ppap_evaluer_preuve(
  p_numero smallint, p_cible public.version_document, p_preuve public.version_document
) returns text language sql stable set search_path = '' as $$
  select case
    when p_preuve.id is null or p_preuve.projet_id <> p_cible.projet_id
      or p_preuve.document_id = p_cible.document_id
      or p_preuve.statut not in ('approuve','publie') then 'invalide'
    when p_cible.statut <> 'brouillon' then 'valide'
    when p_numero = 7 then coreflow_private.ppap_etat_preuve_plan(p_cible,p_preuve)
    when p_numero = 18 then 'invalide'
    when exists (
      select 1 from public.version_document suivante
      where suivante.document_id = p_preuve.document_id and suivante.numero > p_preuve.numero
        and suivante.statut in ('approuve','publie')
    ) then 'obsolete'
    else 'valide'
  end;
$$;

create function coreflow_private.ppap_psw_transition() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  psw coreflow_private.ppap_psw;
  completude jsonb;
  preuves jsonb;
begin
  if not exists (select 1 from public.dossier_ppap where document_id = new.document_id) then return new; end if;
  if new.statut = 'publie' then
    raise exception 'ppap_psw_signature_pending' using errcode = '23514';
  end if;
  select * into psw from coreflow_private.ppap_psw where version_id = new.id;
  if not found then
    if old.statut = 'brouillon' and new.statut = 'verification' and exists (
      select 1 from coreflow_private.ppap_profil_version_document where version_id = new.id
    ) then raise exception 'ppap_psw_fields' using errcode = '23514'; end if;
    return new;
  end if;
  if old.statut = 'brouillon' and new.statut = 'verification' then
    perform coreflow_private.ppap_psw_champs(psw.donnees);
    completude := coreflow_private.ppap_calculer_completude(new.id);
    if not coalesce((completude->>'complet')::boolean,false) then
      raise exception 'ppap_requirements_incomplete' using errcode = '23514';
    end if;
    if psw.identification is distinct from coreflow_private.ppap_psw_identification(new.id)
      or psw.identification->>'client' is distinct from completude#>>'{profil,client}'
      or psw.identification->>'niveau' is distinct from completude#>>'{profil,niveau}' then
      raise exception 'ppap_psw_identity_changed' using errcode = '23514';
    end if;
    select coalesce(jsonb_agg(jsonb_build_object('categorie',e.numero,'version',s.version_document_id,
      'etat',s.etat,'libelle',d.libelle,'numero',v.numero)
      order by e.numero,s.version_document_id),'[]'::jsonb) into preuves
    from coreflow_private.ppap_preuve_soumise s join public.element_ppap e on e.id = s.element_id
    join public.version_document v on v.id = s.version_document_id
    join public.document d on d.id = v.document_id where e.version_id = new.id;
    update coreflow_private.ppap_psw set instantane = jsonb_build_object('format','qnexus-psw/1',
      'version',new.id,'revision',psw.revision,'identification',psw.identification,'donnees',psw.donnees,
      'profil',completude->'profil','preuves',preuves,'fige_le',now()) where version_id = new.id;
    insert into public.audit_log (utilisateur_id,action,objet,apres)
      values (auth.uid(),'ppap.psw_fige',new.id::text,jsonb_build_object('revision',psw.revision,'profil',completude#>>'{profil,id}'));
  elsif new.statut = 'approuve' and (psw.instantane is null or (
    select count(*) from public.approbation a where a.version_id = new.id and a.decision = 'accepte' and a.signature = 'null'::jsonb
  ) <> 2) then
    raise exception 'ppap_psw_transition' using errcode = '23514';
  end if;
  return new;
end $$;
-- Exécuté après le garde de complétude M06.3B qui fige les preuves, avant le garde générique.
create trigger ppap_z_psw_transition before update of statut on public.version_document
for each row when (old.statut is distinct from new.statut) execute function coreflow_private.ppap_psw_transition();

create function coreflow_private.ppap_psw_cible(p_version uuid, p_droit text) returns public.version_document
language plpgsql volatile set search_path = '' as $$
declare cible public.version_document;
begin
  select v.* into cible from public.version_document v join public.dossier_ppap d on d.document_id = v.document_id
    where v.id = p_version;
  perform coreflow_private.ppap_projet_autorise(cible.projet_id,p_droit);
  if p_droit <> 'R' then
    select v.* into cible from public.version_document v join public.dossier_ppap d on d.document_id = v.document_id
      where v.id = p_version for update of v,d;
    if exists (select 1 from public.version_document v where v.document_id = cible.document_id and v.numero > cible.numero) then
      raise exception 'ppap_psw_not_current' using errcode = '40001';
    end if;
  end if;
  return cible;
end $$;

create function public.ppap_psw_lire(p_version uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cible public.version_document := coreflow_private.ppap_psw_cible(p_version,'R');
  psw coreflow_private.ppap_psw;
  preuves jsonb;
  decisions jsonb;
  projet public.projet;
begin
  select * into psw from coreflow_private.ppap_psw where version_id = p_version;
  select * into projet from public.projet where id = cible.projet_id;
  select coalesce(jsonb_agg(jsonb_build_object('etape',a.etape,'decision',a.decision,
    'acteur',coalesce(l.apres->>'acteur_nom',u.nom),'date',a.date_decision,'motif',l.motif) order by a.date_decision,a.id),'[]'::jsonb) into decisions
  from public.approbation a join public.utilisateur u on u.id = a.utilisateur_id
  left join public.audit_log l on l.objet = p_version::text and l.action = 'ppap.psw_decision_interne'
    and l.apres->>'decision_id' = a.id::text
  where a.version_id = p_version and a.signature = 'null'::jsonb and psw.instantane is not null;
  select coalesce(jsonb_agg(case when coreflow_private.lit_version((x->>'version')::uuid) then x
    else jsonb_build_object('categorie',x->'categorie','etat','invisible') end order by ord),'[]'::jsonb)
    into preuves from jsonb_array_elements(psw.instantane->'preuves') with ordinality t(x,ord);
  return jsonb_build_object('version',cible.id,'statut',cible.statut,'revision',coalesce(psw.revision,0),
    'identification',coalesce(psw.identification,coreflow_private.ppap_psw_identification(cible.id)),
    'donnees',psw.donnees,'fige_le',psw.instantane->'fige_le','profil',psw.instantane#>'{profil,id}',
    'preuves',preuves,'decisions',decisions,
    'courante',not exists (select 1 from public.version_document v where v.document_id = cible.document_id and v.numero > cible.numero),
    'peut_modifier',coreflow_private.autorise(projet.entreprise_id,projet.site_id,projet.id,'ppap','U'),
    'peut_decider',coreflow_private.autorise(projet.entreprise_id,projet.site_id,projet.id,'ppap','V')
      and not exists (select 1 from public.audit_log l where l.objet = p_version::text
        and l.utilisateur_id = auth.uid() and l.action in ('ppap.psw_enregistre','ppap.psw_revision','ppap.soumission_verification'))
      and not exists (select 1 from public.approbation a where a.version_id = p_version
        and a.utilisateur_id = auth.uid() and a.signature = 'null'::jsonb)
  );
end $$;

create function public.ppap_psw_enregistrer(p_version uuid,p_revision integer,p_donnees jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cible public.version_document := coreflow_private.ppap_psw_cible(p_version,'U');
  ancien coreflow_private.ppap_psw;
  donnees jsonb;
  identification jsonb := coreflow_private.ppap_psw_identification(p_version);
begin
  if cible.statut <> 'brouillon' then raise exception 'ppap_psw_immutable' using errcode = '23514'; end if;
  donnees := coreflow_private.ppap_psw_champs(p_donnees);
  if identification is null then raise exception 'ppap_psw_fields' using errcode = '23514'; end if;
  select * into ancien from coreflow_private.ppap_psw where version_id = p_version;
  if p_revision is distinct from coalesce(ancien.revision,0) then
    raise exception 'ppap_psw_conflict' using errcode = '40001';
  end if;
  if ancien.donnees is not distinct from donnees and ancien.identification is not distinct from identification then
    return public.ppap_psw_lire(p_version);
  end if;
  insert into coreflow_private.ppap_psw (version_id,projet_id,revision,identification,donnees)
    values (p_version,cible.projet_id,coalesce(ancien.revision,0)+1,identification,donnees)
    on conflict (version_id) do update set revision = excluded.revision, identification = excluded.identification, donnees = excluded.donnees;
  insert into public.audit_log (utilisateur_id,action,objet,avant,apres)
    values (auth.uid(),'ppap.psw_enregistre',p_version::text,ancien.donnees,donnees);
  return public.ppap_psw_lire(p_version);
end $$;

create function public.ppap_psw_soumettre(p_version uuid,p_revision integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare cible public.version_document := coreflow_private.ppap_psw_cible(p_version,'U');
declare enregistree integer;
begin
  select revision into enregistree from coreflow_private.ppap_psw where version_id = cible.id;
  if not found then raise exception 'ppap_psw_fields' using errcode = '23514'; end if;
  if p_revision is distinct from enregistree then raise exception 'ppap_psw_conflict' using errcode = '40001'; end if;
  perform public.ppap_soumettre(p_version);
  return public.ppap_psw_lire(p_version);
end $$;

create function public.ppap_psw_decider(p_version uuid,p_etape text,p_decision text,p_motif text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  cible public.version_document := coreflow_private.ppap_psw_cible(p_version,'V');
  motif text := nullif(btrim(p_motif),'');
  acte uuid;
begin
  if p_etape is null or p_etape not in ('verification','approbation') or p_decision is null
    or p_decision not in ('accepte','refuse') or length(motif) > 4000
    or (p_decision = 'refuse' and coalesce(motif,'') !~ '[^[:space:]]') then
    raise exception 'ppap_psw_fields' using errcode = '23514';
  end if;
  if exists (select 1 from public.audit_log l where l.objet = p_version::text and l.utilisateur_id = auth.uid()
    and l.action in ('ppap.psw_enregistre','ppap.psw_revision','ppap.soumission_verification')) then
    raise exception 'ppap_psw_separation' using errcode = '42501';
  end if;
  if cible.statut <> 'verification' or not exists (
    select 1 from coreflow_private.ppap_psw where version_id = p_version and instantane is not null
  ) or exists (select 1 from public.approbation where version_id = p_version and (etape = p_etape or decision = 'refuse'))
    or (p_etape = 'approbation' and not exists (
      select 1 from public.approbation where version_id = p_version and etape = 'verification' and decision = 'accepte'
        and signature = 'null'::jsonb and utilisateur_id <> auth.uid()
    )) then raise exception 'ppap_psw_transition' using errcode = '23514'; end if;
  if not coalesce((coreflow_private.ppap_calculer_completude(p_version)->>'complet')::boolean,false) then
    raise exception 'ppap_requirements_incomplete' using errcode = '23514';
  end if;

  insert into public.approbation (version_id,utilisateur_id,etape,decision,signature)
    values (p_version,auth.uid(),p_etape,p_decision,'null'::jsonb) returning id into acte;
  insert into public.audit_log (utilisateur_id,action,objet,motif,apres)
    values (auth.uid(),'ppap.psw_decision_interne',p_version::text,motif,
      jsonb_build_object('decision_id',acte,'etape',p_etape,'decision',p_decision,
        'acteur_nom',(select nom from public.utilisateur where id = auth.uid())));
  if p_etape = 'approbation' and p_decision = 'accepte' then
    update public.version_document set statut = 'approuve' where id = p_version;
    update public.dossier_ppap set statut = 'approuve' where document_id = cible.document_id;
  end if;
  return public.ppap_psw_lire(p_version);
end $$;

create function public.ppap_psw_reviser(p_version uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  cible public.version_document := coreflow_private.ppap_psw_cible(p_version,'U');
  donnees jsonb;
  nouvelle uuid;
  identification jsonb;
begin
  select p.donnees into donnees from coreflow_private.ppap_psw p where p.version_id = p_version and p.instantane is not null;
  if donnees is null or not (cible.statut = 'approuve' or (cible.statut = 'verification' and exists (
    select 1 from public.approbation where version_id = p_version and decision = 'refuse'
  ))) then raise exception 'ppap_psw_transition' using errcode = '23514'; end if;
  insert into public.version_document (document_id,projet_id,numero)
    values (cible.document_id,cible.projet_id,cible.numero+1) returning id into nouvelle;
  identification := coreflow_private.ppap_psw_identification(nouvelle);
  if identification is null then raise exception 'ppap_psw_fields' using errcode = '23514'; end if;
  insert into public.element_ppap (version_id,projet_id,numero,applicabilite,statut)
    select nouvelle,cible.projet_id,n,true,'applicabilite_a_definir' from generate_series(1,18) n;
  insert into coreflow_private.ppap_psw (version_id,projet_id,parent_id,revision,identification,donnees)
    values (nouvelle,cible.projet_id,p_version,1,identification,donnees);
  update public.dossier_ppap set statut = 'brouillon' where document_id = cible.document_id;
  insert into public.audit_log (utilisateur_id,action,objet,apres)
    values (auth.uid(),'ppap.psw_revision',nouvelle::text,jsonb_build_object('parent',p_version,'numero',cible.numero+1));
  return nouvelle;
end $$;

revoke all on function coreflow_private.ppap_figer_psw(), coreflow_private.ppap_psw_champs(jsonb),
  coreflow_private.ppap_psw_identification(uuid), coreflow_private.ppap_psw_transition(), coreflow_private.ppap_psw_cible(uuid,text),
  public.ppap_psw_lire(uuid), public.ppap_psw_enregistrer(uuid,integer,jsonb),
  public.ppap_psw_soumettre(uuid,integer), public.ppap_psw_decider(uuid,text,text,text), public.ppap_psw_reviser(uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.ppap_psw_lire(uuid), public.ppap_psw_enregistrer(uuid,integer,jsonb),
  public.ppap_psw_soumettre(uuid,integer), public.ppap_psw_decider(uuid,text,text,text), public.ppap_psw_reviser(uuid) to authenticated;

commit;
