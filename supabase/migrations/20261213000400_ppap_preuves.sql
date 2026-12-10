-- M06.3B · PPAP-01/02, S06, TRA-04/05.
begin;

create table coreflow_private.ppap_demande_preuve (
  acteur uuid not null references public.utilisateur,
  demande uuid not null,
  operation jsonb not null,
  primary key (acteur, demande)
);

create table coreflow_private.ppap_preuve_soumise (
  element_id uuid not null,
  version_document_id uuid not null,
  etat text not null check (etat in ('valide','invalide','obsolete','plan_en_attente')),
  primary key (element_id, version_document_id),
  foreign key (element_id, version_document_id) references public.preuve_ppap (element_id, version_document_id)
);

alter table coreflow_private.ppap_demande_preuve enable row level security;
alter table coreflow_private.ppap_preuve_soumise enable row level security;
revoke all on coreflow_private.ppap_demande_preuve, coreflow_private.ppap_preuve_soumise
  from public, anon, authenticated, service_role;

create trigger ppap_figer_preuve_soumise before update or delete on coreflow_private.ppap_preuve_soumise
for each row execute function coreflow_private.ppap_figer_profil();

-- L'adaptateur de la PR #3 devra comparer la publication applicable à une date PPAP validée.
-- Un statut documentaire seul ne prouve ni la date d'effet ni le périmètre opérationnel.
create function coreflow_private.ppap_etat_preuve_plan(p_cible public.version_document, p_preuve public.version_document)
returns text language sql stable set search_path = '' as $$
  select case when exists (
    select 1 from public.document d where d.id = p_preuve.document_id and d.projet_id = p_cible.projet_id and d.type = 'plan'
  ) then 'plan_en_attente' else 'invalide' end;
$$;

create function coreflow_private.ppap_evaluer_preuve(
  p_numero smallint, p_cible public.version_document, p_preuve public.version_document
) returns text language sql stable set search_path = '' as $$
  select case
    when p_preuve.id is null or p_preuve.projet_id <> p_cible.projet_id
      or p_preuve.document_id = p_cible.document_id
      or p_preuve.statut not in ('approuve','publie') then 'invalide'
    when p_cible.statut <> 'brouillon' then 'valide'
    when p_numero = 7 then coreflow_private.ppap_etat_preuve_plan(p_cible,p_preuve)
    when exists (
      select 1 from public.version_document suivante
      where suivante.document_id = p_preuve.document_id and suivante.numero > p_preuve.numero
        and suivante.statut in ('approuve','publie')
    ) then 'obsolete'
    else 'valide'
  end;
$$;

create function public.ppap_preuves_disponibles(p_element uuid, p_filtre text default '', p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  element public.element_ppap;
  cible public.version_document;
  filtre text := lower(btrim(coalesce(p_filtre, '')));
begin
  select * into element from public.element_ppap where id = p_element;
  perform coreflow_private.ppap_projet_autorise(element.projet_id, 'U');
  select * into cible from public.version_document where id = element.version_id;
  if length(filtre) > 160 or p_offset is null or p_offset < 0 then
    raise exception 'ppap_invalid_search' using errcode = '23514';
  end if;
  if cible.statut <> 'brouillon' or not element.applicabilite or element.numero = 7 or not exists (
    select 1 from coreflow_private.ppap_profil_version_document where version_id = cible.id
  ) then return '[]'::jsonb; end if;

  return coalesce((select jsonb_agg(to_jsonb(x) order by x.libelle,x.numero desc,x.id) from (
    select v.id, v.numero, d.libelle, d.type, v.statut
    from public.document d join public.version_document v on v.document_id = d.id
    where d.projet_id = cible.projet_id and d.id <> cible.document_id
      and v.statut in ('approuve','publie') and coreflow_private.lit_version(v.id)
      and (filtre = '' or position(filtre in lower(d.libelle)) > 0 or position(filtre in lower(d.type)) > 0)
      and coreflow_private.ppap_evaluer_preuve(element.numero,cible,v) = 'valide'
      and not exists (select 1 from public.preuve_ppap p where p.element_id = element.id and p.version_document_id = v.id)
    order by d.libelle,v.numero desc,v.id limit 26 offset p_offset
  ) x), '[]'::jsonb);
end $$;

create function public.ppap_etat_preuves(p_version uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  cible public.version_document;
begin
  select v.* into cible from public.version_document v
    join public.dossier_ppap d on d.document_id = v.document_id where v.id = p_version;
  perform coreflow_private.ppap_projet_autorise(cible.projet_id, 'R');
  return coalesce((
    select jsonb_agg(jsonb_build_object('element_id',e.id,'version_document_id',l.version_document_id,'etat',
      case when not coreflow_private.lit_version(l.version_document_id) then 'invisible'
        else coalesce(s.etat, coreflow_private.ppap_evaluer_preuve(e.numero,cible,p)) end)
      order by e.numero,l.version_document_id)
    from public.element_ppap e
    join public.preuve_ppap l on l.element_id = e.id
    join public.version_document p on p.id = l.version_document_id
    left join coreflow_private.ppap_preuve_soumise s using (element_id,version_document_id)
    where e.version_id = cible.id
  ), '[]'::jsonb);
end $$;

create function public.ppap_modifier_preuve(p_element uuid, p_preuve uuid, p_ajouter boolean, p_demande uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  element public.element_ppap;
  cible public.version_document;
  preuve public.version_document;
  operation jsonb;
  deja_recue jsonb;
  etat text;
  modifie boolean;
begin
  select * into element from public.element_ppap where id = p_element;
  perform coreflow_private.ppap_projet_autorise(element.projet_id, 'U');
  if p_preuve is null or p_ajouter is null or p_demande is null then
    raise exception 'ppap_invalid_proof' using errcode = '23514';
  end if;
  operation := jsonb_build_object('element',p_element,'preuve',p_preuve,'ajouter',p_ajouter);
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text || ':' || p_demande::text,26064));
  select * into cible from public.version_document where id = element.version_id for update;
  -- L'association du profil et les mutations de preuves verrouillent aussi la version PPAP.
  select * into element from public.element_ppap where id = p_element;
  select d.operation into deja_recue from coreflow_private.ppap_demande_preuve d
    where d.acteur = auth.uid() and d.demande = p_demande;
  if found then
    if deja_recue <> operation then raise exception 'ppap_proof_conflict' using errcode = '40001'; end if;
    return coreflow_private.ppap_calculer_completude(cible.id);
  end if;
  if cible.statut is distinct from 'brouillon' or not exists (
    select 1 from coreflow_private.ppap_profil_version_document where version_id = cible.id
  ) then raise exception 'ppap_proof_requires_draft_profile' using errcode = '23514'; end if;

  if p_ajouter then
    if not element.applicabilite then raise exception 'ppap_proof_not_applicable' using errcode = '23514'; end if;
    if element.numero = 7 then raise exception 'ppap_plan_contract_pending' using errcode = '23514'; end if;
    select * into preuve from public.version_document where id = p_preuve and projet_id = cible.projet_id;
    if not found or not coreflow_private.lit_version(preuve.id) then
      raise exception 'ppap_access' using errcode = '42501';
    end if;
    etat := coreflow_private.ppap_evaluer_preuve(element.numero,cible,preuve);
    if etat = 'obsolete' then raise exception 'ppap_proof_obsolete' using errcode = '23514'; end if;
    if etat <> 'valide' then raise exception 'ppap_invalid_proof' using errcode = '23514'; end if;
    insert into public.preuve_ppap (element_id,version_document_id,projet_id)
      values (element.id,preuve.id,cible.projet_id) on conflict do nothing;
    modifie := found;
  else
    delete from public.preuve_ppap where element_id = element.id and version_document_id = p_preuve;
    modifie := found;
  end if;

  if modifie then
    insert into public.audit_log (utilisateur_id,action,objet,avant,apres)
      values (auth.uid(),case when p_ajouter then 'ppap.preuve_ajoutee' else 'ppap.preuve_retiree' end,
        cible.id::text,case when not p_ajouter then operation - 'ajouter' end,
        case when p_ajouter then operation - 'ajouter' end);
  end if;
  insert into coreflow_private.ppap_demande_preuve (acteur,demande,operation) values (auth.uid(),p_demande,operation);
  return coreflow_private.ppap_calculer_completude(cible.id);
end $$;

create or replace function coreflow_private.ppap_calculer_completude(p_version uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('profil',to_jsonb(p),'complet',count(*) = 18 and bool_and(exigence.satisfaite),
    'attendus',count(*) filter (where exigence.decision <> 'non_applicable'),
    'satisfaits',count(*) filter (where exigence.decision <> 'non_applicable' and exigence.satisfaite),
    'elements',jsonb_agg(to_jsonb(exigence) order by exigence.numero))
  from coreflow_private.ppap_profil_version_document pv
  join coreflow_private.ppap_profil_client p on p.id = pv.profil_id
  join public.version_document v on v.id = pv.version_id
  cross join lateral (
    select r.numero,r.decision,
      e.id is not null and (r.decision = 'non_applicable' or exists (
        select 1 from public.preuve_ppap l
        join public.version_document preuve on preuve.id = l.version_document_id
        left join coreflow_private.ppap_preuve_soumise s using (element_id,version_document_id)
        where l.element_id = e.id
          and coalesce(s.etat,coreflow_private.ppap_evaluer_preuve(e.numero,v,preuve)) = 'valide'
      )) as satisfaite
    from jsonb_to_recordset(p.exigences) r(numero integer,decision text)
    left join public.element_ppap e on e.version_id = v.id and e.numero = r.numero
  ) exigence where v.id = p_version
  group by p.id;
$$;

create or replace function coreflow_private.ppap_verifier_applicabilite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  resultat jsonb;
begin
  if exists (select 1 from coreflow_private.ppap_profil_version_document where version_id = new.id) then
    insert into coreflow_private.ppap_preuve_soumise (element_id,version_document_id,etat)
      select l.element_id,l.version_document_id,coreflow_private.ppap_evaluer_preuve(e.numero,old,p)
      from public.element_ppap e join public.preuve_ppap l on l.element_id = e.id
      join public.version_document p on p.id = l.version_document_id where e.version_id = new.id;
  end if;
  resultat := coreflow_private.ppap_calculer_completude(new.id);
  if resultat is null then
    if exists (select 1 from public.element_ppap e where e.version_id = new.id and e.statut = 'applicabilite_a_definir')
      or exists (select 1 from coreflow_private.ppap_creation c
        join public.dossier_ppap d on d.id = c.dossier_id where d.document_id = new.document_id) then
      raise exception 'ppap_requirements_pending' using errcode = '23514';
    end if;
  elsif not (resultat->>'complet')::boolean then
    raise exception 'ppap_requirements_incomplete' using errcode = '23514';
  end if;
  return new;
end $$;

revoke all on function coreflow_private.ppap_etat_preuve_plan(public.version_document,public.version_document),
  coreflow_private.ppap_evaluer_preuve(smallint,public.version_document,public.version_document),
  public.ppap_preuves_disponibles(uuid,text,integer), public.ppap_etat_preuves(uuid),
  public.ppap_modifier_preuve(uuid,uuid,boolean,uuid) from public, anon, authenticated, service_role;
grant execute on function public.ppap_preuves_disponibles(uuid,text,integer), public.ppap_etat_preuves(uuid),
  public.ppap_modifier_preuve(uuid,uuid,boolean,uuid) to authenticated;

commit;
