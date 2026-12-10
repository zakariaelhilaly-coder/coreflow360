-- M06.3A · PPAP-02, TRA-04/05. Les règles sont issues du contrat client.
begin;

create table coreflow_private.ppap_profil_client (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet,
  client text not null,
  niveau smallint not null check (niveau between 1 and 5),
  version integer not null check (version > 0),
  contrat text not null,
  publie_le timestamptz not null default now(),
  exigences jsonb not null,
  unique (projet_id, client, niveau, version),
  unique (id, projet_id)
);

create table coreflow_private.ppap_profil_version_document (
  version_id uuid primary key,
  projet_id uuid not null,
  profil_id uuid not null,
  foreign key (version_id, projet_id) references public.version_document (id, projet_id),
  foreign key (profil_id, projet_id) references coreflow_private.ppap_profil_client (id, projet_id)
);

alter table coreflow_private.ppap_profil_client enable row level security;
alter table coreflow_private.ppap_profil_version_document enable row level security;
revoke all on coreflow_private.ppap_profil_client, coreflow_private.ppap_profil_version_document
  from public, anon, authenticated, service_role;

create function coreflow_private.ppap_figer_profil() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'ppap_profile_immutable' using errcode = '23514';
end $$;

create trigger ppap_figer_profil before update or delete on coreflow_private.ppap_profil_client
for each row execute function coreflow_private.ppap_figer_profil();
create trigger ppap_figer_profil before update or delete on coreflow_private.ppap_profil_version_document
for each row execute function coreflow_private.ppap_figer_profil();

create function coreflow_private.ppap_projet_autorise(p_projet uuid, p_action text) returns public.projet
language plpgsql stable set search_path = '' as $$
declare
  projet public.projet;
begin
  select * into projet from public.projet where id = p_projet;
  if not found or not coreflow_private.session_document_active()
    or not coreflow_private.autorise(projet.entreprise_id, projet.site_id, projet.id, 'ppap', p_action) then
    raise exception 'ppap_access' using errcode = '42501';
  end if;
  return projet;
end $$;

create function public.ppap_profils(p_projet uuid, p_niveau integer) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  projet public.projet := coreflow_private.ppap_projet_autorise(p_projet, 'R');
begin
  return jsonb_build_object(
    'peut_publier', coreflow_private.autorise(projet.entreprise_id, projet.site_id, projet.id, 'ppap', 'U'),
    'profils', coalesce((
      select jsonb_agg(to_jsonb(p) order by p.version desc) from coreflow_private.ppap_profil_client p
      where p.projet_id = projet.id and p.client = projet.client and p.niveau = p_niveau
    ), '[]'::jsonb)
  );
end $$;

create function public.ppap_publier_profil(p_projet uuid, p_niveau integer, p_contrat text, p_exigences jsonb, p_base uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  projet public.projet;
  precedent coreflow_private.ppap_profil_client;
  publie coreflow_private.ppap_profil_client;
begin
  perform 1 from public.projet where id = p_projet for share;
  projet := coreflow_private.ppap_projet_autorise(p_projet, 'U');
  if nullif(btrim(projet.client), '') is null or p_niveau is null or p_niveau not between 1 and 5
    or coalesce(p_contrat, '') !~ '[^[:space:]]' or length(btrim(p_contrat)) > 160
    or jsonb_typeof(p_exigences) is distinct from 'array' then
    raise exception 'ppap_invalid_profile' using errcode = '23514';
  end if;
  if jsonb_array_length(p_exigences) <> 18 or
     (select count(distinct e->>'numero') from jsonb_array_elements(p_exigences) e) <> 18 or exists (
    select 1 from jsonb_array_elements(p_exigences) e
    where jsonb_typeof(e) <> 'object'
       or jsonb_typeof(e->'numero') is distinct from 'number'
       or e->>'numero' !~ '^([1-9]|1[0-8])$'
       or coalesce(e->>'decision', '') not in ('soumettre','conserver','non_applicable')
       or coalesce(jsonb_typeof(e->'justification'), 'null') not in ('null','string')
       or coalesce(jsonb_typeof(e->'attendu'), 'null') not in ('null','string')
       or length(e->>'justification') > 4000 or length(e->>'attendu') > 1000
       or (e->>'decision' = 'non_applicable' and coalesce(e->>'justification', '') !~ '[^[:space:]]')
  ) then
    raise exception 'ppap_invalid_requirements' using errcode = '23514';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(projet.id::text || ':' || p_niveau::text, 26063));
  select * into precedent from coreflow_private.ppap_profil_client p
    where p.projet_id = projet.id and p.client = projet.client and p.niveau = p_niveau
    order by version desc limit 1;
  if precedent.id is distinct from p_base then
    raise exception 'ppap_profile_conflict' using errcode = '40001';
  end if;
  insert into coreflow_private.ppap_profil_client (projet_id,client,niveau,version,contrat,exigences)
    select projet.id, projet.client, p_niveau, coalesce(precedent.version,0) + 1, btrim(p_contrat),
      jsonb_agg(jsonb_build_object('numero',(e->>'numero')::int, 'decision',e->>'decision',
        'justification',case when e->>'decision' = 'non_applicable' then btrim(e->>'justification') end,
        'attendu',nullif(btrim(e->>'attendu'),'')) order by (e->>'numero')::int)
    from jsonb_array_elements(p_exigences) e returning * into publie;
  insert into public.audit_log (utilisateur_id,action,objet,motif,apres)
    values (auth.uid(),'ppap.profil_publie',publie.id::text,publie.contrat,to_jsonb(publie));
  return to_jsonb(publie);
end $$;

create function public.ppap_associer_profil(p_version uuid, p_profil uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  cible record;
  projet public.projet;
  profil coreflow_private.ppap_profil_client;
  lie uuid;
begin
  select v.*, d.niveau into cible from public.version_document v
    join public.dossier_ppap d on d.document_id = v.document_id where v.id = p_version for update of v;
  if not found then raise exception 'ppap_access' using errcode = '42501'; end if;
  select * into projet from coreflow_private.ppap_projet_autorise(cible.projet_id, 'U');
  select profil_id into lie from coreflow_private.ppap_profil_version_document where version_id = p_version;
  if lie = p_profil then return; end if;
  if cible.statut <> 'brouillon' or lie is not null then
    raise exception 'ppap_profile_immutable' using errcode = '23514';
  end if;
  select * into profil from coreflow_private.ppap_profil_client p
    where p.id = p_profil and p.projet_id = cible.projet_id and p.client = projet.client and p.niveau = cible.niveau;
  if not found then raise exception 'ppap_profile_not_applicable' using errcode = '23514'; end if;
  if (select count(*) from public.element_ppap where version_id = p_version) <> 18 then
    raise exception 'ppap_invalid_requirements' using errcode = '23514';
  end if;
  insert into coreflow_private.ppap_profil_version_document (version_id,projet_id,profil_id)
    values (p_version,projet.id,profil.id);
  update public.element_ppap e
    set applicabilite = x.decision <> 'non_applicable', statut = 'profil_' || x.decision
    from jsonb_to_recordset(profil.exigences) x(numero integer,decision text)
    where e.version_id = p_version and e.numero = x.numero;
  insert into public.audit_log (utilisateur_id,action,objet,apres)
    values (auth.uid(),'ppap.profil_associe',p_version::text,jsonb_build_object('profil',profil.id,'version_profil',profil.version,'projet',projet.id));
end $$;

create function coreflow_private.ppap_calculer_completude(p_version uuid) returns jsonb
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
        where l.element_id = e.id and preuve.projet_id = v.projet_id
          and preuve.document_id <> v.document_id and preuve.statut in ('approuve','publie')
      )) as satisfaite
    from jsonb_to_recordset(p.exigences) r(numero integer,decision text)
    left join public.element_ppap e on e.version_id = v.id and e.numero = r.numero
  ) exigence where v.id = p_version
  group by p.id;
$$;

create function public.ppap_completude(p_version uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  projet uuid;
begin
  select v.projet_id into projet from public.version_document v
    join public.dossier_ppap d on d.document_id = v.document_id where v.id = p_version;
  perform coreflow_private.ppap_projet_autorise(projet, 'R');
  return coreflow_private.ppap_calculer_completude(p_version);
end $$;

-- Complète le garde M06.2 pour les nouveaux dossiers et les versions explicitement rattachées.
create or replace function coreflow_private.ppap_verifier_applicabilite() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  resultat jsonb := coreflow_private.ppap_calculer_completude(new.id);
begin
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

create function public.ppap_soumettre(p_version uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  cible record;
begin
  select v.*, d.id as dossier_id into cible from public.version_document v
    join public.dossier_ppap d on d.document_id = v.document_id where v.id = p_version for update of v, d;
  if not found then raise exception 'ppap_access' using errcode = '42501'; end if;
  perform coreflow_private.ppap_projet_autorise(cible.projet_id, 'U');
  if cible.statut = 'verification' then return; end if;
  if cible.statut <> 'brouillon' or exists (
    select 1 from public.version_document v where v.document_id = cible.document_id and v.numero > cible.numero
  ) then raise exception 'ppap_not_current_draft' using errcode = '23514'; end if;
  if not exists (select 1 from coreflow_private.ppap_profil_version_document where version_id = p_version) then
    raise exception 'ppap_requirements_pending' using errcode = '23514';
  end if;
  update public.version_document set statut = 'verification' where id = p_version;
  update public.dossier_ppap set statut = 'verification' where id = cible.dossier_id;
  insert into public.audit_log (utilisateur_id,action,objet,apres)
    values (auth.uid(),'ppap.soumission_verification',p_version::text,jsonb_build_object('dossier',cible.dossier_id,'statut','verification'));
end $$;

revoke all on function coreflow_private.ppap_figer_profil(), coreflow_private.ppap_projet_autorise(uuid,text),
  coreflow_private.ppap_calculer_completude(uuid), public.ppap_profils(uuid,integer),
  public.ppap_publier_profil(uuid,integer,text,jsonb,uuid), public.ppap_associer_profil(uuid,uuid),
  public.ppap_completude(uuid), public.ppap_soumettre(uuid) from public, anon, authenticated, service_role;
grant execute on function public.ppap_profils(uuid,integer), public.ppap_publier_profil(uuid,integer,text,jsonb,uuid),
  public.ppap_associer_profil(uuid,uuid), public.ppap_completude(uuid), public.ppap_soumettre(uuid) to authenticated;

commit;
