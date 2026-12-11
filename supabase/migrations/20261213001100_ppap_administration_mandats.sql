begin;

create function public.ppap_habilitation_responsable_modifier(
  p_dossier uuid, p_chef uuid, p_processus uuid, p_profil uuid,
  p_type_plan text, p_exigence_client text, p_motif text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  projet public.projet;
  avant coreflow_private.ppap_habilitation_responsable;
  apres coreflow_private.ppap_habilitation_responsable;
begin
  select p.* into projet
    from public.dossier_ppap d join public.projet p on p.id = d.projet_id
    where d.id = p_dossier;
  if projet.id is null or not coreflow_private.session_document_active()
    or not coalesce(coreflow_private.autorise_acteur(auth.uid(),projet.entreprise_id,projet.site_id,null,'comptes','G'),false) then
    raise exception 'ppap_mandate_admin' using errcode = '42501';
  end if;
  if coalesce(p_motif,'') !~ '[^[:space:]]' or length(p_motif) > 1000 then
    raise exception 'ppap_mandate_reason' using errcode = '23514';
  end if;

  perform 1 from public.dossier_ppap where id = p_dossier for update;
  select * into avant from coreflow_private.ppap_habilitation_responsable
    where dossier_id = p_dossier for update;
  if p_chef is null then
    if avant.dossier_id is null then return; end if;
    delete from coreflow_private.ppap_habilitation_responsable where dossier_id = p_dossier;
  else
    if p_chef = auth.uid()
      or not coalesce(coreflow_private.autorise_acteur(p_chef,projet.entreprise_id,projet.site_id,projet.id,'ppap','R'),false)
      or not exists (
        select 1 from public.affectation a where a.utilisateur_id = p_chef and a.projet_id = projet.id
          and a.site_id = projet.site_id and a.entreprise_id = projet.entreprise_id and a.role_id = 'chef'
      ) then raise exception 'ppap_mandate_recipient' using errcode = '42501'; end if;
    insert into coreflow_private.ppap_habilitation_responsable
      (dossier_id,projet_id,chef_id,processus_id,profil_id,type_plan,exigence_client)
    values (p_dossier,projet.id,p_chef,p_processus,p_profil,p_type_plan,nullif(btrim(p_exigence_client),''))
    on conflict (dossier_id) do update set chef_id=excluded.chef_id,processus_id=excluded.processus_id,
      profil_id=excluded.profil_id,type_plan=excluded.type_plan,exigence_client=excluded.exigence_client
    returning * into apres;
    if avant is not distinct from apres then return; end if;
  end if;

  -- Toute modification du contexte invalide la designation aval precedente.
  delete from coreflow_private.ppap_mandat_plan where dossier_id = p_dossier;
  insert into public.audit_log(utilisateur_id,action,objet,motif,avant,apres)
    values (auth.uid(),'ppap.habilitation_responsable_modifiee',p_dossier::text,btrim(p_motif),to_jsonb(avant),to_jsonb(apres));
end $$;

revoke all on function public.ppap_habilitation_responsable_modifier(uuid,uuid,uuid,uuid,text,text,text)
  from public,anon,authenticated,service_role;
grant execute on function public.ppap_habilitation_responsable_modifier(uuid,uuid,uuid,uuid,text,text,text)
  to authenticated;

create or replace function public.ppap_responsable_modifier(p_dossier uuid, p_responsable uuid, p_motif text) returns void
language plpgsql security definer set search_path='' as $$
declare
  projet public.projet;
  habilitation coreflow_private.ppap_habilitation_responsable;
  mandat coreflow_private.ppap_mandat_plan;
  action text;
begin
  select p.* into projet from public.dossier_ppap d join public.projet p on p.id=d.projet_id where d.id=p_dossier;
  perform coreflow_private.ppap_projet_autorise(projet.id,'R');
  perform 1 from public.dossier_ppap where id=p_dossier for update;
  select h.* into habilitation from coreflow_private.ppap_habilitation_responsable h
    join public.affectation a on a.utilisateur_id=h.chef_id and a.projet_id=h.projet_id
      and a.site_id=projet.site_id and a.entreprise_id=projet.entreprise_id and a.role_id='chef'
    where h.dossier_id=p_dossier and h.projet_id=projet.id and h.chef_id=auth.uid()
    for share of h,a;
  if not found then raise exception 'ppap_responsable_habilitation' using errcode='42501'; end if;
  if coalesce(p_motif,'') !~ '[^[:space:]]' or length(p_motif)>1000 then
    raise exception 'ppap_responsable_motif' using errcode='23514';
  end if;
  if p_responsable is not null and (p_responsable=auth.uid() or not coreflow_private.autorise_acteur(
      p_responsable,projet.entreprise_id,projet.site_id,projet.id,'ppap','U')) then
    raise exception 'ppap_responsable_cible' using errcode='42501';
  end if;

  select * into mandat from coreflow_private.ppap_mandat_plan where dossier_id=p_dossier for update;
  if p_responsable is null then
    delete from coreflow_private.ppap_mandat_plan where dossier_id=p_dossier;
    action := 'ppap.responsable_revoque';
  else
    if mandat.dossier_id is not null and (mandat.processus_id,mandat.profil_id,mandat.type_plan,mandat.exigence_client)
      is distinct from (habilitation.processus_id,habilitation.profil_id,habilitation.type_plan,habilitation.exigence_client) then
      raise exception 'ppap_responsable_contexte' using errcode='23514';
    end if;
    insert into coreflow_private.ppap_mandat_plan (dossier_id,responsable_id,processus_id,profil_id,type_plan,exigence_client)
    values (p_dossier,p_responsable,habilitation.processus_id,habilitation.profil_id,habilitation.type_plan,habilitation.exigence_client)
    on conflict (dossier_id) do update set responsable_id=excluded.responsable_id
    where ppap_mandat_plan.responsable_id is distinct from excluded.responsable_id;
    action := 'ppap.responsable_designe';
  end if;
  if found then
    insert into public.audit_log (utilisateur_id,action,objet,motif,avant,apres)
    values (auth.uid(),action,p_dossier::text,btrim(p_motif),
      jsonb_build_object('projet',projet.id,'responsable',mandat.responsable_id),
      jsonb_build_object('projet',projet.id,'responsable',p_responsable));
  end if;
end $$;

create function public.ppap_responsable_candidats(p_dossier uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare projet public.projet;
begin
  select p.* into projet from public.dossier_ppap d join public.projet p on p.id=d.projet_id
    where d.id=p_dossier;
  perform coreflow_private.ppap_projet_autorise(projet.id,'R');
  if not exists (
    select 1 from coreflow_private.ppap_habilitation_responsable h
    join public.affectation a on a.utilisateur_id=h.chef_id and a.projet_id=h.projet_id
      and a.site_id=projet.site_id and a.entreprise_id=projet.entreprise_id and a.role_id='chef'
    where h.dossier_id=p_dossier and h.projet_id=projet.id and h.chef_id=auth.uid()
  ) then return null; end if;
  return jsonb_build_object(
    'actuel',(select responsable_id from coreflow_private.ppap_mandat_plan where dossier_id=p_dossier),
    'candidats',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'label',u.nom) order by u.nom,u.id)
      from public.membre_entreprise m join public.utilisateur u on u.id=m.utilisateur_id
      where m.entreprise_id=projet.entreprise_id and m.statut='actif' and u.id<>auth.uid()
        and coreflow_private.autorise_acteur(u.id,projet.entreprise_id,projet.site_id,projet.id,'ppap','U')),'[]'::jsonb)
  );
end $$;
revoke all on function public.ppap_responsable_candidats(uuid) from public,anon,authenticated,service_role;
grant execute on function public.ppap_responsable_candidats(uuid) to authenticated;
commit;
