-- M06.5B · PPAP-05, TRA-05/06. Préparation interne uniquement.
begin;

create table coreflow_private.ppap_partage_client (
  id uuid primary key default gen_random_uuid(),
  version_id uuid not null,
  projet_id uuid not null,
  destinataire_id uuid not null references public.utilisateur,
  cree_par uuid not null references public.utilisateur,
  demande uuid not null,
  cree_le timestamptz not null default now(),
  expiration timestamptz not null check (isfinite(expiration) and expiration > cree_le),
  manifeste jsonb not null,
  revoque_le timestamptz,
  revoque_par uuid references public.utilisateur,
  motif_revocation text,
  foreign key (version_id,projet_id) references public.version_document(id,projet_id),
  unique (cree_par,demande),
  unique (id,version_id,projet_id,destinataire_id),
  check ((revoque_le is null and revoque_par is null and motif_revocation is null)
    or (revoque_le is not null and revoque_par is not null and motif_revocation is not null and motif_revocation ~ '[^[:space:]]'))
);
create index ppap_partage_client_version on coreflow_private.ppap_partage_client(version_id,cree_le);

-- La nomenclature de décision et la validation du mandat seront fixées avant ouverture.
create table coreflow_private.ppap_decision_client (
  id uuid primary key default gen_random_uuid(),
  partage_id uuid not null,
  version_id uuid not null,
  projet_id uuid not null,
  acteur_id uuid not null,
  date_decision timestamptz not null default now(),
  decision text not null check (decision ~ '[^[:space:]]'),
  motif text,
  preuve_id uuid,
  foreign key (partage_id,version_id,projet_id,acteur_id)
    references coreflow_private.ppap_partage_client(id,version_id,projet_id,destinataire_id),
  foreign key (preuve_id,projet_id) references public.version_document(id,projet_id)
);
alter table coreflow_private.ppap_partage_client enable row level security;
alter table coreflow_private.ppap_decision_client enable row level security;
revoke all on coreflow_private.ppap_partage_client,coreflow_private.ppap_decision_client
  from public,anon,authenticated,service_role;

create function coreflow_private.ppap_figer_partage_client() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_table_name = 'ppap_decision_client' then
    if tg_op = 'INSERT' then raise exception 'ppap_client_mandate_pending' using errcode = '23514'; end if;
    raise exception 'ppap_client_decision_immutable' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' or old.revoque_le is not null or new.revoque_le is null or
    (to_jsonb(old)-array['revoque_le','revoque_par','motif_revocation']) is distinct from
    (to_jsonb(new)-array['revoque_le','revoque_par','motif_revocation']) then
    raise exception 'ppap_share_immutable' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger ppap_figer_partage_client before update or delete on coreflow_private.ppap_partage_client
for each row execute function coreflow_private.ppap_figer_partage_client();
create trigger ppap_fermer_decision_client before insert or update or delete on coreflow_private.ppap_decision_client
for each row execute function coreflow_private.ppap_figer_partage_client();

create function coreflow_private.ppap_partage_projet(p_version uuid,p_droit text) returns public.projet
language plpgsql stable set search_path = '' as $$
declare projet public.projet;
begin
  select * into projet from coreflow_private.ppap_projet_autorise((
    select v.projet_id from public.version_document v join public.dossier_ppap d on d.document_id=v.document_id where v.id=p_version
  ),p_droit);
  if not exists (
    select 1 from public.membre_entreprise m where m.entreprise_id=projet.entreprise_id and m.utilisateur_id=auth.uid()
      and m.statut='actif' and m.type_membre='interne'
  ) then raise exception 'ppap_share_access' using errcode = '42501'; end if;
  return projet;
end $$;

create function coreflow_private.ppap_partage_destinataires(p_projet public.projet)
returns table(id uuid,nom text) language sql stable set search_path = '' as $$
  select u.id,u.nom
  from public.membre_entreprise m join public.utilisateur u on u.id=m.utilisateur_id
  where m.entreprise_id=p_projet.entreprise_id and m.statut='actif' and m.type_membre='externe'
    and u.statut='actif' and u.id<>auth.uid()
    and exists (select 1 from public.affectation a where a.utilisateur_id=u.id and a.entreprise_id=m.entreprise_id
      and a.site_id=p_projet.site_id and a.projet_id=p_projet.id and a.role_id='auditeur')
    and coreflow_private.autorise_acteur(u.id,m.entreprise_id,p_projet.site_id,p_projet.id,'ppap','R')
  order by u.nom,u.id;
$$;

create function coreflow_private.ppap_partage_candidats(p_version uuid)
returns table(categorie smallint,version uuid,libelle text,numero integer)
language sql stable set search_path = '' as $$
  select e.numero,v.id,d.libelle,v.numero
  from public.element_ppap e join coreflow_private.ppap_preuve_soumise s on s.element_id=e.id
  join public.version_document v on v.id=s.version_document_id and v.projet_id=e.projet_id
  join public.document d on d.id=v.document_id
  join coreflow_private.ppap_profil_version_document pv on pv.version_id=e.version_id
  join coreflow_private.ppap_profil_client p on p.id=pv.profil_id
  join lateral jsonb_to_recordset(p.exigences) x(numero integer,decision text) on x.numero=e.numero
  where e.version_id=p_version and x.decision='soumettre' and s.etat='valide'
    and v.statut in ('approuve','publie') and coreflow_private.lit_version(v.id)
  order by e.numero,v.id;
$$;

create function coreflow_private.ppap_partage_preparable(p_version uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.version_document v join coreflow_private.ppap_psw s on s.version_id=v.id
    where v.id=p_version and v.statut in ('verification','approuve') and s.instantane is not null
      and not exists (select 1 from public.version_document x where x.document_id=v.document_id and x.numero>v.numero)
      and not exists (select 1 from public.approbation a where a.version_id=v.id and a.decision='refuse')
      and coalesce((coreflow_private.ppap_calculer_completude(v.id)->>'complet')::boolean,false)
  );
$$;

create function public.ppap_partages_lire(p_version uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  projet public.projet := coreflow_private.ppap_partage_projet(p_version,'R');
  peut_modifier boolean := coreflow_private.autorise(projet.entreprise_id,projet.site_id,projet.id,'ppap','U');
  preparable boolean := coreflow_private.ppap_partage_preparable(p_version);
begin
  return jsonb_build_object('preparable',preparable,'peut_modifier',peut_modifier,
    'blocages',jsonb_build_array('signature_publication','mandat_client'),
    'destinataires',case when peut_modifier and preparable then coalesce((
      select jsonb_agg(to_jsonb(r) order by r.nom,r.id) from coreflow_private.ppap_partage_destinataires(projet) r
    ),'[]'::jsonb) else '[]'::jsonb end,
    'candidats',case when peut_modifier and preparable then coalesce((
      select jsonb_agg(to_jsonb(c) order by c.categorie,c.version) from coreflow_private.ppap_partage_candidats(p_version) c
    ),'[]'::jsonb) else '[]'::jsonb end,
    'partages',coalesce((
      select jsonb_agg(jsonb_build_object('id',s.id,'version',s.version_id,'destinataire',u.nom,
        'destinataire_actif',exists (select 1 from coreflow_private.ppap_partage_destinataires(projet) r where r.id=s.destinataire_id),
        'expiration',s.expiration,'cree_le',s.cree_le,'revoque_le',s.revoque_le,'motif',s.motif_revocation,
        'etat',case when s.revoque_le is not null then 'revoque' when s.expiration <= now() then 'expire' else 'preparation' end,
        'manifeste',coalesce((
          select jsonb_agg(case when coreflow_private.lit_version((x->>'version')::uuid)
            then x||'{"visible":true}'::jsonb else jsonb_build_object('categorie',x->'categorie','visible',false) end order by ord)
          from jsonb_array_elements(s.manifeste) with ordinality t(x,ord)
        ),'[]'::jsonb)) order by s.cree_le desc,s.id)
      from coreflow_private.ppap_partage_client s join public.utilisateur u on u.id=s.destinataire_id
      where s.version_id=p_version
    ),'[]'::jsonb),
    'decisions',coalesce((
      select jsonb_agg(jsonb_build_object('id',d.id,'partage',d.partage_id,'version',d.version_id,
        'acteur',u.nom,'date',d.date_decision,'decision',d.decision,'motif',d.motif,
        'preuve',case when coreflow_private.lit_version(d.preuve_id) then d.preuve_id end) order by d.date_decision,d.id)
      from coreflow_private.ppap_decision_client d join public.utilisateur u on u.id=d.acteur_id where d.version_id=p_version
    ),'[]'::jsonb));
end $$;

create function public.ppap_partage_preparer(p_version uuid,p_destinataire uuid,p_expiration timestamptz,p_choix jsonb,p_demande uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  projet public.projet := coreflow_private.ppap_partage_projet(p_version,'U');
  precedent coreflow_private.ppap_partage_client;
  choix jsonb;
  manifeste jsonb;
  partage uuid;
begin
  if p_demande is null or p_destinataire is null or p_expiration is null or not isfinite(p_expiration)
    or jsonb_typeof(p_choix) is distinct from 'array' then raise exception 'ppap_share_invalid' using errcode = '23514'; end if;
  if jsonb_array_length(p_choix) not between 1 and 500 or exists (
    select 1 from jsonb_array_elements(p_choix) x
    where jsonb_typeof(x) <> 'object' or x-array['categorie','version'] <> '{}'::jsonb
      or jsonb_typeof(x->'categorie') is distinct from 'number' or coalesce(x->>'categorie','') !~ '^([1-9]|1[0-8])$'
      or jsonb_typeof(x->'version') is distinct from 'string'
      or not pg_input_is_valid(coalesce(x->>'version',''),'uuid')
  ) then raise exception 'ppap_share_invalid' using errcode = '23514'; end if;
  select jsonb_agg(to_jsonb(x) order by x.categorie,x.version) into choix
    from (select distinct x.categorie,x.version from jsonb_to_recordset(p_choix) x(categorie integer,version uuid)) x;
  if jsonb_array_length(choix)<>jsonb_array_length(p_choix) then raise exception 'ppap_share_invalid' using errcode='23514'; end if;

  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||p_demande::text,26066));
  select * into precedent from coreflow_private.ppap_partage_client s where s.cree_par=auth.uid() and s.demande=p_demande;
  if found then
    if (precedent.version_id,precedent.destinataire_id,precedent.expiration) is distinct from (p_version,p_destinataire,p_expiration)
      or choix is distinct from (select jsonb_agg(x-array['libelle','numero'] order by ord)
        from jsonb_array_elements(precedent.manifeste) with ordinality t(x,ord))
    then raise exception 'ppap_share_conflict' using errcode = '40001'; end if;
    return precedent.id;
  end if;
  perform coreflow_private.ppap_psw_cible(p_version,'U');
  if p_expiration <= now() then raise exception 'ppap_share_invalid' using errcode = '23514'; end if;
  if not coreflow_private.ppap_partage_preparable(p_version) then
    raise exception 'ppap_share_not_ready' using errcode = '23514';
  end if;
  if not exists (select 1 from coreflow_private.ppap_partage_destinataires(projet) r where r.id=p_destinataire) then
    raise exception 'ppap_share_recipient' using errcode = '42501';
  end if;
  select jsonb_agg(to_jsonb(c) order by c.categorie,c.version) into manifeste
    from coreflow_private.ppap_partage_candidats(p_version) c
    join jsonb_to_recordset(choix) x(categorie integer,version uuid) on (x.categorie,x.version)=(c.categorie,c.version);
  if coalesce(jsonb_array_length(manifeste),0)<>jsonb_array_length(choix) then
    raise exception 'ppap_share_evidence' using errcode = '42501';
  end if;
  insert into coreflow_private.ppap_partage_client (version_id,projet_id,destinataire_id,cree_par,demande,expiration,manifeste)
    values (p_version,projet.id,p_destinataire,auth.uid(),p_demande,p_expiration,manifeste) returning id into partage;
  insert into public.audit_log (utilisateur_id,action,objet,apres) values
    (auth.uid(),'ppap.partage_prepare',partage::text,jsonb_build_object('version',p_version,'destinataire',p_destinataire,
      'expiration',p_expiration,'manifeste',manifeste));
  return partage;
end $$;

create function public.ppap_partage_revoquer(p_partage uuid,p_motif text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  partage coreflow_private.ppap_partage_client;
begin
  select * into partage from coreflow_private.ppap_partage_client where id=p_partage;
  perform coreflow_private.ppap_partage_projet(partage.version_id,'U');
  select * into partage from coreflow_private.ppap_partage_client where id=p_partage for update;
  if partage.revoque_le is not null then return; end if;
  if coalesce(p_motif,'') !~ '[^[:space:]]' or length(p_motif)>1000 then
    raise exception 'ppap_share_invalid' using errcode = '23514';
  end if;
  update coreflow_private.ppap_partage_client set revoque_le=now(),revoque_par=auth.uid(),motif_revocation=btrim(p_motif)
    where id=p_partage;
  insert into public.audit_log (utilisateur_id,action,objet,motif,apres)
    values (auth.uid(),'ppap.partage_revoque',p_partage::text,btrim(p_motif),jsonb_build_object('version',partage.version_id));
end $$;

revoke all on function coreflow_private.ppap_figer_partage_client(),coreflow_private.ppap_partage_projet(uuid,text),
  coreflow_private.ppap_partage_destinataires(public.projet),coreflow_private.ppap_partage_candidats(uuid),
  coreflow_private.ppap_partage_preparable(uuid),public.ppap_partages_lire(uuid),
  public.ppap_partage_preparer(uuid,uuid,timestamptz,jsonb,uuid),public.ppap_partage_revoquer(uuid,text)
  from public,anon,authenticated,service_role;
grant execute on function public.ppap_partages_lire(uuid),public.ppap_partage_preparer(uuid,uuid,timestamptz,jsonb,uuid),
  public.ppap_partage_revoquer(uuid,text) to authenticated;

commit;
