-- AMD-04 : résolution des responsables dans l’équipe autorisée du projet.
create function public.amdec_responsables(p_projet uuid)
returns table(id uuid,nom text)
language sql stable security definer set search_path='' as $$
  select distinct u.id,u.nom from public.projet p
  join public.affectation a on a.entreprise_id=p.entreprise_id and a.site_id=p.site_id
    and (a.projet_id is null or a.projet_id=p.id) and a.role_id not in ('consultant','auditeur')
  join public.utilisateur u on u.id=a.utilisateur_id and u.statut='actif'
  where p.id=p_projet and coreflow_private.session_document_active()
    and coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'amdec','R')
    and coreflow_private.membre_actif(p.entreprise_id,u.id)
  order by u.nom,u.id;
$$;
revoke all on function public.amdec_responsables(uuid) from public,anon,authenticated;
grant execute on function public.amdec_responsables(uuid) to authenticated;
