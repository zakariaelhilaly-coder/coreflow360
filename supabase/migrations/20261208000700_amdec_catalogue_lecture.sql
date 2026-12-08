-- AMD-03 et AMD-05 : lecture du catalogue selon l’affectation effective au projet.
create function public.amdec_catalogue_lire(p_projet uuid,p_type text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.projet; gestion boolean;
begin
  select * into p from public.projet where id=p_projet;
  if p.id is null or not coreflow_private.session_document_active()
    or not coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'amdec','R')
      and not coreflow_private.autorise(p.entreprise_id,p.site_id,null,'modeles','G') then
    raise exception 'Catalogue hors périmètre' using errcode='42501';
  end if;
  gestion := coreflow_private.autorise(p.entreprise_id,p.site_id,null,'modeles','G');
  return jsonb_build_object(
    'grids',coalesce((select jsonb_agg(jsonb_build_object('id',g.id,'version',g.version,'contenu',g.contenu)
      order by g.client,g.version) from public.grille_cotation g
      where g.entreprise_id=p.entreprise_id and g.type='action-priority-v1'
        and (g.contenu->>'status'='validated' or gestion)), '[]'::jsonb),
    'entries',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'reference',e.reference,'revision',e.revision,'contenu',e.contenu)
      order by e.reference,e.revision) from public.entree_generique e join public.bibliotheque_amdec b on b.id=e.bibliotheque_id
      where e.entreprise_id=p.entreprise_id and e.type='mode' and e.statut='publie' and b.famille_processus=p_type), '[]'::jsonb),
    'templates',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'reference',m.reference,'version',m.version,'contenu',m.contenu)
      order by m.reference,m.version) from public.modele_amdec m
      where m.entreprise_id=p.entreprise_id and m.type=p_type and m.statut='publie'), '[]'::jsonb)
  );
end $$;
revoke all on function public.amdec_catalogue_lire(uuid,text) from public,anon,authenticated;
grant execute on function public.amdec_catalogue_lire(uuid,text) to authenticated;
