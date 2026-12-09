-- Adapted from Malak M06.2: reservation, private deposit, finalization and idempotent deadlines.
create function coreflow_private.msa_verifier_gestion_site(p_site uuid)
returns void language plpgsql set search_path='' as $$
declare entreprise uuid;
begin
  select entreprise_id into entreprise from public.site where id=p_site;
  if entreprise is null or not coreflow_private.session_document_active()
    or not coreflow_private.autorise(entreprise,p_site,null,'msa','U') then
    raise exception 'msa_access' using errcode='42501';
  end if;
  perform 1 from public.membre_entreprise where entreprise_id=entreprise
    and utilisateur_id=auth.uid() and statut='actif' for share;
  if not found then raise exception 'msa_access' using errcode='42501'; end if;
end $$;
revoke all on function coreflow_private.msa_verifier_gestion_site(uuid) from public,anon,authenticated,service_role;

create table coreflow_private.msa_certificat (
  id uuid primary key default gen_random_uuid(),
  acteur uuid not null references public.utilisateur,
  instrument_id uuid not null references public.instrument,
  chemin text unique not null,
  expire_le timestamptz not null default now() + interval '30 minutes'
);

create function public.msa_reserver_certificat(p_site uuid, p_instrument uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare identifiant uuid := gen_random_uuid();
declare chemin text := format('certificats/%s/%s/certificat.pdf', p_site, identifiant);
begin
  perform coreflow_private.msa_verifier_gestion_site(p_site);
  if not exists (select 1 from public.instrument where id = p_instrument and site_id = p_site and etalonnage_applicable)
  then raise exception 'msa_access' using errcode = '42501'; end if;
  insert into coreflow_private.msa_certificat(id, acteur, instrument_id, chemin)
    values (identifiant, auth.uid(), p_instrument, chemin);
  return jsonb_build_object('id', identifiant, 'path', chemin);
end $$;

create function coreflow_private.msa_peut_deposer(p_chemin text)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from coreflow_private.msa_certificat c join public.instrument i on i.id = c.instrument_id
    join public.site s on s.id = i.site_id
    where c.chemin = p_chemin and c.acteur = auth.uid() and c.expire_le > now()
      and coreflow_private.session_document_active()
      and coreflow_private.autorise(s.entreprise_id, s.id, null, 'msa', 'U'));
$$;

create policy msa_deposer_certificat on storage.objects for insert to authenticated
  with check (bucket_id = 'coreflow-documents-prives' and coreflow_private.msa_peut_deposer(name));

create policy msa_certificat_depot_restriction on storage.objects as restrictive
  for insert to authenticated with check (
    bucket_id<>'coreflow-documents-prives' or split_part(name,'/',1)<>'certificats'
    or coreflow_private.msa_peut_deposer(name)
  );
create policy msa_certificat_depot_anonyme on storage.objects as restrictive
  for insert to anon with check (
    bucket_id<>'coreflow-documents-prives' or split_part(name,'/',1)<>'certificats'
  );
create policy msa_certificat_modification on storage.objects as restrictive
  for update to anon,authenticated using (
    bucket_id<>'coreflow-documents-prives' or split_part(name,'/',1)<>'certificats'
  ) with check (
    bucket_id<>'coreflow-documents-prives' or split_part(name,'/',1)<>'certificats'
  );
create policy msa_certificat_suppression on storage.objects as restrictive
  for delete to anon,authenticated using (
    bucket_id<>'coreflow-documents-prives' or split_part(name,'/',1)<>'certificats'
  );

create function public.msa_enregistrer_etalonnage(p_id uuid, p_effet timestamptz, p_echeance timestamptz, p_decision text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare reservation coreflow_private.msa_certificat;
declare site uuid;
begin
  select * into reservation from coreflow_private.msa_certificat where id = p_id and acteur = auth.uid()
    and expire_le > now() for update;
  if not found then raise exception 'msa_access' using errcode = '42501'; end if;
  select site_id into site from public.instrument where id = reservation.instrument_id for update;
  perform coreflow_private.msa_verifier_gestion_site(site);
  if p_effet is null or p_echeance is null or not isfinite(p_effet) or not isfinite(p_echeance)
     or p_echeance <= p_effet
     or not exists (select 1 from storage.objects where bucket_id = 'coreflow-documents-prives'
       and name = reservation.chemin and metadata->>'mimetype' = 'application/pdf'
       and case when metadata->>'size' ~ '^[0-9]{1,8}$' then (metadata->>'size')::bigint between 1 and 10485760 else false end)
  then raise exception 'msa_certificate' using errcode = '22023'; end if;
  if p_decision is null or p_decision not in ('accepte','refuse') then
    raise exception 'msa_calibration_decision' using errcode='22023';
  end if;
  if exists (select 1 from public.etalonnage where instrument_id = reservation.instrument_id and date_effet = p_effet)
  then raise exception 'msa_calibration_duplicate' using errcode = '23505'; end if;
  insert into public.etalonnage(id, instrument_id, date_effet, echeance, certificat, decision)
    values (p_id, reservation.instrument_id, p_effet, p_echeance, reservation.chemin, p_decision);
  delete from coreflow_private.msa_certificat where id = p_id;
  return p_id;
end $$;

create function public.msa_preparer_echeances(p_delai interval)
returns bigint language plpgsql security definer set search_path = '' as $$
declare ajoutes bigint;
begin
  if p_delai is null or p_delai < interval '0' or p_delai > interval '180 days' then raise exception 'msa_input' using errcode = '22023'; end if;
  insert into public.outbox_evenement(type, objet_id, cle_idempotence, payload)
    select 'echeance_etalonnage', e.id, 'msa:etalonnage:' || e.id || ':' || phase.etat,
      jsonb_build_object('siteId', i.site_id, 'instrumentId', i.id, 'expiry', e.echeance, 'stage', phase.etat)
    from public.instrument i
    join lateral (select * from public.etalonnage e where e.instrument_id = i.id and e.date_effet <= now()
      order by e.date_effet desc, e.id limit 1) e on true
    cross join lateral (select case when e.echeance <= now() then 'expired' else 'upcoming' end as etat) phase
    where i.etalonnage_applicable and e.decision = 'accepte' and e.echeance <= now() + p_delai
      and not exists (select 1 from public.etalonnage autre where autre.instrument_id = e.instrument_id
        and autre.date_effet = e.date_effet and autre.id <> e.id)
    on conflict (cle_idempotence) do nothing;
  get diagnostics ajoutes = row_count;
  return ajoutes;
end $$;

alter table coreflow_private.msa_certificat enable row level security;
revoke all on coreflow_private.msa_certificat from public,anon,authenticated,service_role;
revoke all on function public.msa_reserver_certificat(uuid,uuid),
 public.msa_enregistrer_etalonnage(uuid,timestamptz,timestamptz,text),
 coreflow_private.msa_peut_deposer(text),public.msa_preparer_echeances(interval)
 from public,anon,authenticated;
grant execute on function public.msa_reserver_certificat(uuid,uuid),
 public.msa_enregistrer_etalonnage(uuid,timestamptz,timestamptz,text),
 coreflow_private.msa_peut_deposer(text) to authenticated;
grant execute on function public.msa_preparer_echeances(interval) to service_role;

alter table public.etalonnage add column enregistre_le timestamptz;
alter table public.etalonnage alter column enregistre_le set default now();

create table coreflow_private.msa_criteres (
  id uuid primary key default gen_random_uuid(),
  projet_id uuid not null references public.projet,
  methode text not null check(methode in ('anova','moyenne_etendue','kappa','biais','linearite','stabilite')),
  version integer not null check(version>0),
  seuils jsonb not null check(jsonb_typeof(seuils)='object'),
  auteur uuid not null references public.utilisateur,
  cree_le timestamptz not null default now(),
  motif text not null check(nullif(btrim(motif),'') is not null),
  unique(projet_id,methode,version)
);
alter table coreflow_private.msa_criteres enable row level security;
revoke all on coreflow_private.msa_criteres from public,anon,authenticated,service_role;
create trigger figer_msa_criteres before update or delete on coreflow_private.msa_criteres
for each row execute function coreflow_private.figer_ligne();

create function public.msa_versionner_criteres(p_projet uuid,p_methode text,p_seuils jsonb,p_motif text)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.projet; nouvel_id uuid;
begin
  select * into p from public.projet where id=p_projet;
  if p.id is null or not coreflow_private.session_document_active()
    or not coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'msa','U') then
    raise exception 'msa_access' using errcode='42501';
  end if;
  if p_seuils is null or jsonb_typeof(p_seuils)<>'object' or p_seuils='{}'
    or exists(select 1 from jsonb_each(p_seuils) s where jsonb_typeof(s.value)<>'number'
      or s.key not in ('maxPercentRR','maxPercentTolerance','minNdc','minReferenceAgreement','minReferenceKappa'))
    or nullif(btrim(p_motif),'') is null then
    raise exception 'msa_invalid_criteria' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p.id::text||p_methode,6206));
  insert into coreflow_private.msa_criteres(projet_id,methode,version,seuils,auteur,motif)
    select p.id,p_methode,coalesce(max(version),0)+1,p_seuils,auth.uid(),btrim(p_motif)
    from coreflow_private.msa_criteres where projet_id=p.id and methode=p_methode
    returning id into nouvel_id;
  return nouvel_id;
end $$;
revoke all on function public.msa_versionner_criteres(uuid,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.msa_versionner_criteres(uuid,text,jsonb,text) to authenticated;
