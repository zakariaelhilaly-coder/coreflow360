-- PPAP-01/02 · Raccordement daté, fermé sans contrat Plan ou désignation de dossier.
begin;

create table coreflow_private.ppap_mandat_plan (
  dossier_id uuid primary key references public.dossier_ppap,
  responsable_id uuid not null references public.utilisateur,
  processus_id uuid not null references public.processus,
  profil_id uuid references coreflow_private.ppap_profil_client,
  type_plan text not null default 'production' check (type_plan in ('production','prototype','pre_lancement','safe_launch')),
  exigence_client text,
  check (type_plan = 'production' or (profil_id is not null and nullif(btrim(exigence_client),'') is not null))
);
alter table coreflow_private.ppap_mandat_plan enable row level security;
revoke all on coreflow_private.ppap_mandat_plan from public,anon,authenticated,service_role;
create trigger audit_ppap_mandat_plan after insert or update or delete on coreflow_private.ppap_mandat_plan
for each row execute function coreflow_private.journaliser();

create table coreflow_private.ppap_plan7 (
  version_id uuid primary key references public.version_document,
  projet_id uuid not null references public.projet,
  document_id uuid not null references public.document,
  source_id uuid not null,
  processus_id uuid not null references public.processus,
  production timestamptz not null,
  fuseau text not null,
  date_effet timestamptz not null,
  publie_le timestamptz not null,
  publie_par uuid not null references public.utilisateur,
  foreign key (source_id,projet_id) references public.version_document(id,projet_id)
);
alter table coreflow_private.ppap_plan7 enable row level security;
revoke all on coreflow_private.ppap_plan7 from public,anon,authenticated,service_role;
create trigger figer_ppap_plan7 before insert or update or delete on coreflow_private.ppap_plan7
for each row execute function coreflow_private.figer_contenu_version('version_id');
create trigger audit_ppap_plan7 after insert or update or delete on coreflow_private.ppap_plan7
for each row execute function coreflow_private.journaliser();

create function coreflow_private.ppap_plan7_resoudre(p_cible public.version_document, p_document uuid, p_date timestamptz)
returns jsonb language plpgsql stable set search_path='' as $$
declare
  mandat coreflow_private.ppap_mandat_plan;
  plan public.plan_surveillance;
  publication record;
begin
  if to_regprocedure('coreflow_private.plan_publication_applicable(uuid,timestamp with time zone)') is null then
    return jsonb_build_object('etat','plan_en_attente');
  end if;
  select m.* into mandat from coreflow_private.ppap_mandat_plan m
    join public.dossier_ppap d on d.id=m.dossier_id
    join public.processus s on s.id=m.processus_id and s.projet_id=d.projet_id
    where d.document_id=p_cible.document_id and d.projet_id=p_cible.projet_id
      and (m.type_plan='production' or exists (
        select 1 from coreflow_private.ppap_profil_version_document v where v.version_id=p_cible.id and v.profil_id=m.profil_id
      ));
  if not found then return jsonb_build_object('etat','mandat_absent'); end if;
  if p_document is null or p_date is null then return jsonb_build_object('etat','selection_absente'); end if;
  select p.* into plan from public.plan_surveillance p join public.document d
    on d.id=p.document_id and d.projet_id=p.projet_id and d.type='plan'
    where p.document_id=p_document and p.projet_id=p_cible.projet_id and exists (
      select 1 from public.version_document v where v.document_id=d.id and v.projet_id=d.projet_id
        and v.statut='publie' and coreflow_private.lit_version(v.id)
    );
  if not found then return jsonb_build_object('etat','source_invisible'); end if;

  execute 'select version_id, date_effet, publie_le, publie_par
    from coreflow_private.plan_publication_applicable($1,$2) where projet_id=$3'
    into publication using p_document,p_date,p_cible.projet_id;
  if publication.version_id is null then return jsonb_build_object('etat','publication_absente'); end if;
  if not coreflow_private.lit_version(publication.version_id) then return jsonb_build_object('etat','source_invisible'); end if;
  if plan.type <> mandat.type_plan then return jsonb_build_object('etat','type_incompatible'); end if;
  if not exists (select 1 from public.ligne_controle l where l.version_id=publication.version_id)
    or exists (
      select 1 from public.ligne_controle l left join public.operation o on o.id=l.operation_id and o.projet_id=p_cible.projet_id
      where l.version_id=publication.version_id and o.processus_id is distinct from mandat.processus_id
    ) then return jsonb_build_object('etat','processus_incompatible'); end if;
  return to_jsonb(publication) || jsonb_build_object('etat','valide','processus_id',mandat.processus_id);
end $$;

create or replace function coreflow_private.ppap_etat_preuve_plan(p_cible public.version_document,p_preuve public.version_document)
returns text language plpgsql stable set search_path='' as $$
declare
  lien coreflow_private.ppap_plan7;
  courant jsonb;
begin
  select * into lien from coreflow_private.ppap_plan7 where version_id=p_cible.id and source_id=p_preuve.id;
  if not found then return 'plan_en_attente'; end if;
  courant := coreflow_private.ppap_plan7_resoudre(p_cible,lien.document_id,lien.production);
  if courant->>'etat' <> 'valide' then return 'plan_en_attente'; end if;
  if courant->>'version_id' <> lien.source_id::text then return 'obsolete'; end if;
  if courant->>'processus_id' <> lien.processus_id::text then return 'invalide'; end if;
  return 'valide';
end $$;

create function public.ppap_plan7_lire(p_version uuid,p_document uuid default null,p_production text default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  cible public.version_document;
  lien coreflow_private.ppap_plan7;
  resultat jsonb;
  options jsonb;
  autorise boolean;
begin
  select * into cible from public.version_document where id=p_version;
  perform coreflow_private.ppap_projet_autorise(cible.projet_id,'R');
  if not exists (select 1 from public.dossier_ppap where document_id=cible.document_id) then
    raise exception 'ppap_access' using errcode='42501';
  end if;
  select * into lien from coreflow_private.ppap_plan7 where version_id=p_version;
  if cible.statut <> 'brouillon' then
    if lien.source_id is null then return jsonb_build_object('etat','selection_absente'); end if;
    if not coreflow_private.lit_version(lien.source_id) then return jsonb_build_object('etat','source_invisible'); end if;
    return (to_jsonb(lien)-'publie_par') || jsonb_build_object('etat','fige');
  end if;
  select exists (
    select 1 from coreflow_private.ppap_mandat_plan m join public.dossier_ppap d on d.id=m.dossier_id
    join public.projet p on p.id=d.projet_id
    where d.document_id=cible.document_id and m.responsable_id=auth.uid()
      and coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'ppap','U')
  ) into autorise;
  select coalesce(jsonb_agg(jsonb_build_object('id',d.id,'libelle',d.libelle) order by d.libelle,d.id),'[]')
    into options from public.plan_surveillance p join public.document d on d.id=p.document_id
    where d.projet_id=cible.projet_id and p.projet_id=cible.projet_id
      and exists (select 1 from public.version_document v where v.document_id=d.id and v.statut='publie'
        and coreflow_private.lit_version(v.id));
  if p_production is not null and (p_production !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9](\.[0-9]{1,6})?)?(Z|[+-]((0[0-9]|1[0-3]):[0-5][0-9]|14:00))$'
    or not pg_input_is_valid(p_production,'timestamptz')) then
    return jsonb_build_object('etat','date_invalide','modifiable',autorise,'options',options);
  end if;
  resultat := coreflow_private.ppap_plan7_resoudre(cible,coalesce(p_document,lien.document_id),
    coalesce(p_production::timestamptz,lien.production));
  return (resultat-'publie_par') || jsonb_build_object('modifiable',autorise,'options',options,'production',lien.production,
    'fuseau',lien.fuseau,'document_id',case when exists (select 1 from jsonb_array_elements(options) o
      where o->>'id'=lien.document_id::text) then lien.document_id end,
    'enregistre',lien.source_id is not null and resultat->>'version_id'=lien.source_id::text and p_document is null and p_production is null
      and exists (select 1 from public.element_ppap e join public.preuve_ppap p on p.element_id=e.id
        where e.version_id=p_version and e.numero=7 and p.version_document_id=lien.source_id));
end $$;

create function public.ppap_plan7_associer(p_version uuid,p_document uuid,p_production text,p_attendue uuid) returns void
language plpgsql security definer set search_path='' as $$
declare
  cible public.version_document;
  element public.element_ppap;
  valide jsonb;
begin
  select * into cible from public.version_document where id=p_version;
  perform coreflow_private.ppap_projet_autorise(cible.projet_id,'U');
  select * into cible from public.version_document where id=p_version for update;
  perform 1 from coreflow_private.ppap_mandat_plan m join public.dossier_ppap d on d.id=m.dossier_id
    where d.document_id=cible.document_id and m.responsable_id=auth.uid() for share of m;
  if not found then raise exception 'ppap_plan_responsable' using errcode='42501'; end if;
  select * into element from public.element_ppap where version_id=p_version and numero=7;
  if cible.statut <> 'brouillon' or not coalesce(element.applicabilite,false)
    or not exists (select 1 from coreflow_private.ppap_profil_version_document where version_id=p_version) then
    raise exception 'ppap_plan_brouillon' using errcode='23514';
  end if;
  if p_document is null or p_production is null or p_attendue is null then
    raise exception 'ppap_plan_selection_absente' using errcode='23514';
  end if;
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'ppap_plan_isolation' using errcode='40001';
  end if;
  perform 1 from public.document where id=p_document and projet_id=cible.projet_id and type='plan' for update;
  valide := public.ppap_plan7_lire(p_version,p_document,p_production);
  if valide->>'etat' <> 'valide' or valide->>'version_id' is distinct from p_attendue::text then
    raise exception 'ppap_plan_selection_invalide' using errcode='23514';
  end if;
  delete from public.preuve_ppap where element_id=element.id and version_document_id<>p_attendue;
  insert into public.preuve_ppap (element_id,version_document_id,projet_id)
    values (element.id,p_attendue,cible.projet_id) on conflict do nothing;
  -- Relire la provenance exacte sous le verrou document partagé avec la publication Plan.
  valide := coreflow_private.ppap_plan7_resoudre(cible,p_document,p_production::timestamptz);
  insert into coreflow_private.ppap_plan7 (version_id,projet_id,document_id,source_id,processus_id,
    production,fuseau,date_effet,publie_le,publie_par)
  values (p_version,cible.projet_id,p_document,p_attendue,(valide->>'processus_id')::uuid,p_production::timestamptz,
    substring(p_production from '(Z|[+-][0-9]{2}:[0-9]{2})$'),(valide->>'date_effet')::timestamptz,
    (valide->>'publie_le')::timestamptz,(valide->>'publie_par')::uuid)
  on conflict (version_id) do update set document_id=excluded.document_id,source_id=excluded.source_id,
    processus_id=excluded.processus_id,production=excluded.production,fuseau=excluded.fuseau,
    date_effet=excluded.date_effet,publie_le=excluded.publie_le,publie_par=excluded.publie_par;
end $$;

create function coreflow_private.ppap_plan7_verrouiller() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  lien coreflow_private.ppap_plan7;
  source public.version_document;
begin
  select p.* into lien from coreflow_private.ppap_plan7 p join public.element_ppap e
    on e.version_id=p.version_id and e.numero=7 and e.applicabilite
    join public.preuve_ppap l on l.element_id=e.id and l.version_document_id=p.source_id
    where p.version_id=old.id;
  if not found then return new; end if; -- Le garde de complétude traite l’absence de preuve.
  if current_setting('transaction_isolation') <> 'read committed' then
    raise exception 'ppap_plan_isolation' using errcode='40001';
  end if;
  perform 1 from coreflow_private.ppap_mandat_plan m join public.dossier_ppap d on d.id=m.dossier_id
    where d.document_id=old.document_id for share of m;
  perform 1 from public.document where id=lien.document_id for update;
  select * into source from public.version_document where id=lien.source_id;
  if coreflow_private.ppap_etat_preuve_plan(old,source) <> 'valide' then
    raise exception 'ppap_requirements_incomplete' using errcode='23514';
  end if;
  return new;
end $$;

create trigger ppap_00_plan7_verrouiller before update of statut on public.version_document
for each row when (old.statut='brouillon' and new.statut='verification') execute function coreflow_private.ppap_plan7_verrouiller();

revoke all on function coreflow_private.ppap_plan7_resoudre(public.version_document,uuid,timestamptz),
  coreflow_private.ppap_plan7_verrouiller(),public.ppap_plan7_lire(uuid,uuid,text),public.ppap_plan7_associer(uuid,uuid,text,uuid)
from public,anon,authenticated,service_role;
grant execute on function public.ppap_plan7_lire(uuid,uuid,text),public.ppap_plan7_associer(uuid,uuid,text,uuid) to authenticated;
commit;
