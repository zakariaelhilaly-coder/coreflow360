-- M06.2 · PPAP-01, préparation PPAP-02, TRA-04/05.
begin;

create table coreflow_private.ppap_creation (
  acteur uuid not null references public.utilisateur,
  demande uuid not null,
  donnees jsonb not null,
  dossier_id uuid not null unique references public.dossier_ppap,
  version_id uuid not null unique references public.version_document,
  primary key (acteur, demande)
);
alter table coreflow_private.ppap_creation enable row level security;
revoke all on coreflow_private.ppap_creation from public, anon, authenticated, service_role;

-- Les métadonnées minimales ne dépendent pas de la permission de lecture APQP.
create function public.ppap_projets(p_entreprise uuid, p_site uuid, p_projet uuid default null)
returns table(id uuid, entreprise_id uuid, site_id uuid, produit_id uuid, client text, statut text, peut_creer boolean)
language sql stable security definer set search_path = '' as $$
  select p.id, p.entreprise_id, p.site_id, p.produit_id, p.client, p.statut,
    coreflow_private.autorise(p.entreprise_id, p.site_id, p.id, 'ppap', 'C')
  from public.projet p
  where coreflow_private.session_document_active()
    and p.entreprise_id = p_entreprise and p.site_id = p_site and (p_projet is null or p.id = p_projet)
    and (coreflow_private.autorise(p.entreprise_id, p.site_id, p.id, 'ppap', 'R')
      or coreflow_private.autorise(p.entreprise_id, p.site_id, p.id, 'ppap', 'C'))
  order by p.client, p.id;
$$;

create function public.ppap_creer(p_projet uuid, p_demande uuid, p_reference text, p_niveau integer, p_motif text default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  acteur uuid := auth.uid();
  projet public.projet;
  reception coreflow_private.ppap_creation;
  ref text := nullif(btrim(p_reference), '');
  motif text := nullif(btrim(p_motif), '');
  donnees jsonb;
  document_id uuid;
  version_id uuid;
  dossier_id uuid;
begin
  if not coreflow_private.session_document_active() then
    raise exception 'ppap_access' using errcode = '42501';
  end if;
  select * into projet from public.projet where id = p_projet for share;
  if not found then raise exception 'ppap_access' using errcode = '42501'; end if;
  perform 1 from public.membre_entreprise
    where utilisateur_id = acteur and entreprise_id = projet.entreprise_id and statut = 'actif' for share;
  if not found or not coreflow_private.autorise(projet.entreprise_id, projet.site_id, projet.id, 'ppap', 'C') then
    raise exception 'ppap_access' using errcode = '42501';
  end if;
  if p_demande is null or p_niveau is null or p_niveau not between 1 and 5
     or ref is null or ref !~ '[^[:space:]]' or length(ref) > 160 or length(motif) > 4000 then
    raise exception 'ppap_invalid' using errcode = '23514';
  end if;

  donnees := jsonb_build_object('projet', projet.id, 'reference', ref, 'niveau', p_niveau, 'motif', motif);
  perform pg_advisory_xact_lock(hashtextextended(acteur::text || ':' || p_demande::text, 26062));
  select * into reception from coreflow_private.ppap_creation c where c.acteur = auth.uid() and c.demande = p_demande;
  if found then
    if reception.donnees <> donnees then raise exception 'ppap_request_conflict' using errcode = '40001'; end if;
    return jsonb_build_object('dossier', reception.dossier_id, 'version', reception.version_id);
  end if;

  insert into public.document (projet_id, type, libelle)
    values (projet.id, 'ppap', ref) returning id into document_id;
  insert into public.version_document (document_id, projet_id, numero)
    values (document_id, projet.id, 1) returning id into version_id;
  insert into public.dossier_ppap (projet_id, document_id, niveau, statut)
    values (projet.id, document_id, p_niveau, 'brouillon') returning id into dossier_id;
  -- Les numéros identifient le catalogue. L'applicabilité reste à déterminer par le profil client.
  insert into public.element_ppap (version_id, projet_id, numero, applicabilite, statut)
    select version_id, projet.id, numero, true, 'applicabilite_a_definir' from generate_series(1, 18) numero;
  insert into coreflow_private.ppap_creation (acteur, demande, donnees, dossier_id, version_id)
    values (acteur, p_demande, donnees, dossier_id, version_id);
  insert into public.audit_log (utilisateur_id, action, objet, motif, apres)
    values (acteur, 'ppap.creation', dossier_id::text, motif,
      jsonb_build_object('projet', projet.id, 'document', document_id, 'version', version_id, 'niveau', p_niveau));
  return jsonb_build_object('dossier', dossier_id, 'version', version_id);
end $$;

create function coreflow_private.ppap_verifier_applicabilite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.element_ppap e where e.version_id = new.id and e.statut = 'applicabilite_a_definir') then
    raise exception 'ppap_requirements_pending' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger ppap_verifier_applicabilite before update of statut on public.version_document
for each row when (old.statut = 'brouillon' and new.statut = 'verification')
execute function coreflow_private.ppap_verifier_applicabilite();

revoke all on function public.ppap_projets(uuid,uuid,uuid), public.ppap_creer(uuid,uuid,text,integer,text),
  coreflow_private.ppap_verifier_applicabilite() from public, anon, authenticated, service_role;
grant execute on function public.ppap_projets(uuid,uuid,uuid), public.ppap_creer(uuid,uuid,text,integer,text) to authenticated;

commit;
