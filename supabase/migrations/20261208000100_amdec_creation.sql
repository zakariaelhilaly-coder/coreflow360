-- AMD-01 : création atomique d'une étude et de sa première version.
create function public.amdec_creer_etude(
  p_projet uuid, p_type text, p_libelle text, p_perimetre text, p_processus uuid default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  projet public.projet%rowtype;
  document_id uuid;
  etude_id uuid;
  version_id uuid;
begin
  select p.* into projet from public.projet p where p.id = p_projet;
  if projet.id is null or not coreflow_private.session_document_active()
    or not coreflow_private.autorise(projet.entreprise_id, projet.site_id, projet.id, 'amdec', 'C') then
    raise exception 'Création AMDEC hors périmètre' using errcode = '42501';
  end if;

  if p_type is null or p_type not in ('DFMEA', 'PFMEA')
    or coalesce(length(btrim(p_libelle)), 0) not between 1 and 200
    or coalesce(length(btrim(p_perimetre)), 0) not between 1 and 4000 then
    raise exception 'Paramètres AMDEC invalides' using errcode = '22023';
  end if;

  if (p_type = 'DFMEA' and p_processus is not null)
    or (p_type = 'PFMEA' and not exists (
      select 1 from public.processus p where p.id = p_processus and p.projet_id = projet.id
    )) then
    raise exception 'Processus incompatible avec le projet ou le type d’étude' using errcode = '22023';
  end if;

  insert into public.document (projet_id, type, libelle)
  values (projet.id, 'amdec', btrim(p_libelle)) returning id into document_id;
  insert into public.etude_amdec (projet_id, entreprise_id, document_id, type)
  values (projet.id, projet.entreprise_id, document_id, p_type) returning id into etude_id;
  insert into public.version_document (document_id, projet_id, numero, instantane)
  values (document_id, projet.id, 1, jsonb_build_object(
    'perimetre', btrim(p_perimetre), 'produit_id', projet.produit_id, 'processus_id', p_processus
  )) returning id into version_id;
  insert into public.audit_log (utilisateur_id, action, objet, apres)
  values (auth.uid(), 'amdec.creation', etude_id::text, jsonb_build_object(
    'projet_id', projet.id, 'version_id', version_id, 'type', p_type
  ));
  return etude_id;
end;
$$;
revoke all on function public.amdec_creer_etude(uuid,text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.amdec_creer_etude(uuid,text,text,text,uuid) to authenticated;
