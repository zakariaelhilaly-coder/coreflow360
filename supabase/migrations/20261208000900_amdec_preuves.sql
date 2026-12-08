-- AMD-04 : pièces privées, réservées à une action et une version.
create table public.amdec_preuve (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null references public.version_document,
  action_cle uuid not null,
  auteur uuid not null references public.utilisateur,
  nom text not null check (length(nom) between 1 and 180),
  chemin text generated always as ('amdec/'||version_id::text||'/'||id::text) stored,
  taille integer not null check (taille between 1 and 10485760),
  cree_le timestamptz not null default now(),
  disponible boolean not null default false
);
create index amdec_preuve_action_idx on public.amdec_preuve(version_id,action_cle);
alter table public.amdec_preuve enable row level security;
revoke all on public.amdec_preuve from public,anon,authenticated;
grant select(id,version_id,action_cle,nom,taille,cree_le,disponible) on public.amdec_preuve to authenticated;
create policy amdec_preuve_lecture on public.amdec_preuve for select to authenticated using (
  disponible and coreflow_private.session_document_active() and exists (
    select 1 from public.version_document v where v.id=amdec_preuve.version_id
      and coreflow_private.lit_projet(v.projet_id,'amdec')
  )
);

create function public.amdec_preuve_reserver(p_version uuid,p_action uuid,p_nom text,p_taille integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare v public.version_document; r public.amdec_preuve; nom_saisi text;
begin
  v := coreflow_private.amdec_contexte(p_version,'U');
  if v.statut<>'brouillon' or not exists (
    select 1 from jsonb_array_elements(v.instantane->'amdec'->'actions') x where x->>'id'=p_action::text
  ) then raise exception 'Action indisponible' using errcode='23514'; end if;
  nom_saisi := btrim(p_nom);
  if coalesce(length(nom_saisi),0) not between 1 and 180 or nom_saisi ~ '[[:cntrl:]/]' or position(chr(92) in nom_saisi)>0
    or p_taille is null or p_taille not between 1 and 10485760 then
    raise exception 'Preuve invalide' using errcode='22023';
  end if;
  if (select count(*) from public.amdec_preuve p where p.version_id=v.id and p.action_cle=p_action
    and (p.disponible or p.cree_le>now()-interval '15 min'))>=10 then
    raise exception 'Limite des pièces atteinte' using errcode='23514';
  end if;
  insert into public.amdec_preuve(version_id,action_cle,auteur,nom,taille)
    values(v.id,p_action,auth.uid(),nom_saisi,p_taille) returning * into r;
  return jsonb_build_object('id',r.id,'path',r.chemin);
end $$;

create function coreflow_private.amdec_preuve_upload(p_path text,p_metadata jsonb)
returns boolean language sql volatile security definer set search_path='' as $$
  select exists (
    select 1 from public.amdec_preuve a join public.version_document v on v.id=a.version_id
    join public.projet p on p.id=v.projet_id
    where a.chemin=p_path and not a.disponible and a.auteur=auth.uid()
      and v.statut='brouillon' and a.cree_le>clock_timestamp()-interval '15 min'
      -- Storage v1.100.1 probes with the binary Content-Length before transfer.
      -- The final probe uses object metadata from Storage. Never accept an
      -- unknown size or let a preliminary length override the recorded size.
      and jsonb_typeof(p_metadata)='object'
      and p_metadata->>'mimetype'='application/octet-stream'
      and p_metadata->>'contentEncoding' is null
      and case when p_metadata ? 'size'
        then jsonb_typeof(p_metadata->'size')='number' and p_metadata->>'size'=a.taille::text
          and (p_metadata->>'contentLength' is null
            or (jsonb_typeof(p_metadata->'contentLength')='number' and p_metadata->>'contentLength'=a.taille::text))
        else jsonb_typeof(p_metadata->'contentLength')='number' and p_metadata->>'contentLength'=a.taille::text
      end
      and coreflow_private.session_document_active()
      and coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'amdec','U')
      and exists (select 1 from jsonb_array_elements(v.instantane->'amdec'->'actions') x
        where x->>'id'=a.action_cle::text)
    for share of v
  );
$$;
revoke all on function coreflow_private.amdec_preuve_upload(text,jsonb) from public,anon,authenticated;
grant execute on function coreflow_private.amdec_preuve_upload(text,jsonb) to authenticated;
create policy amdec_preuve_depot on storage.objects for insert to authenticated with check (
  bucket_id='coreflow-documents-prives' and coreflow_private.amdec_preuve_upload(name,metadata)
);

-- Prevent a future permissive policy on the shared bucket from bypassing
-- the AMDEC reservation or enabling upsert, move or removal by clients.
create policy amdec_preuve_depot_restriction on storage.objects as restrictive
for insert to authenticated with check (
  bucket_id<>'coreflow-documents-prives' or split_part(name,'/',1)<>'amdec'
  or coreflow_private.amdec_preuve_upload(name,metadata)
);
create policy amdec_preuve_depot_anonyme_interdit on storage.objects as restrictive
for insert to anon with check (
  bucket_id<>'coreflow-documents-prives' or split_part(name,'/',1)<>'amdec'
);
create policy amdec_preuve_modification_interdite on storage.objects as restrictive
for update to anon, authenticated using (
  bucket_id<>'coreflow-documents-prives' or split_part(name,'/',1)<>'amdec'
) with check (
  bucket_id<>'coreflow-documents-prives' or split_part(name,'/',1)<>'amdec'
);
create policy amdec_preuve_suppression_interdite on storage.objects as restrictive
for delete to anon, authenticated using (
  bucket_id<>'coreflow-documents-prives' or split_part(name,'/',1)<>'amdec'
);

create function public.amdec_preuve_confirmer(p_preuve uuid)
returns void language plpgsql security definer set search_path='' as $$
declare r public.amdec_preuve; v public.version_document;
begin
  select * into r from public.amdec_preuve where id=p_preuve and auteur=auth.uid();
  v := coreflow_private.amdec_contexte(r.version_id,'U');
  if v.statut<>'brouillon' or not exists (
    select 1 from jsonb_array_elements(v.instantane->'amdec'->'actions') x where x->>'id'=r.action_cle::text
  ) then raise exception 'Action indisponible' using errcode='23514'; end if;
  if r.disponible then return; end if;
  if r.cree_le<=clock_timestamp()-interval '15 min' then
    raise exception 'Réservation expirée' using errcode='23514';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id='coreflow-documents-prives'
    and o.name=r.chemin and jsonb_typeof(o.metadata->'size')='number'
    and o.metadata->>'size'=r.taille::text and o.metadata->>'mimetype'='application/octet-stream'
    and o.metadata->>'contentEncoding' is null
    and (o.metadata->>'contentLength' is null
      or (jsonb_typeof(o.metadata->'contentLength')='number' and o.metadata->>'contentLength'=r.taille::text))) then
    raise exception 'Dépôt introuvable' using errcode='23514';
  end if;
  update public.amdec_preuve set disponible=true where id=r.id and not disponible;
  if found then
    insert into public.audit_log(utilisateur_id,action,objet,apres,motif)
      values(auth.uid(),'amdec.action',r.version_id::text||'/'||r.action_cle::text,
        jsonb_build_object('preuve_id',r.id,'nom',r.nom,'taille',r.taille),'preuve');
  end if;
end $$;

create function public.amdec_preuve_lecture(p_preuve uuid)
returns text language sql stable security definer set search_path='' as $$
  select a.chemin from public.amdec_preuve a join public.version_document v on v.id=a.version_id
    where a.id=p_preuve and a.disponible and coreflow_private.session_document_active()
      and coreflow_private.lit_projet(v.projet_id,'amdec');
$$;
revoke all on function public.amdec_preuve_reserver(uuid,uuid,text,integer),
  public.amdec_preuve_confirmer(uuid),public.amdec_preuve_lecture(uuid) from public,anon,authenticated;
grant execute on function public.amdec_preuve_reserver(uuid,uuid,text,integer),
  public.amdec_preuve_confirmer(uuid),public.amdec_preuve_lecture(uuid) to authenticated;

-- An expired reservation cannot confirm or accept another upload. The service
-- inventory is deliberately read-only. Remove bytes via the Storage API.
create function public.amdec_preuves_a_purger()
returns table(id uuid,chemin text)
language sql stable security definer set search_path='' as $$
  select a.id,a.chemin from public.amdec_preuve a
    join storage.objects o on o.bucket_id='coreflow-documents-prives' and o.name=a.chemin
  where not a.disponible and a.cree_le<now()-interval '1 hour'
  order by a.cree_le,a.id limit 100;
$$;
revoke all on function public.amdec_preuves_a_purger() from public,anon,authenticated;
grant execute on function public.amdec_preuves_a_purger() to service_role;