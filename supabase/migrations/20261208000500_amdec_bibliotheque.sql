-- AMD-05 : publication de révisions de bibliothèque dans les tables existantes.
create function public.amdec_catalogue(p_projet uuid,p_type text,p_titre text,p_genre text,p_contenu jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.projet; b uuid; resultat uuid; v_reference text := btrim(p_titre);
begin
  select * into p from public.projet where id=p_projet;
  if p.id is null or not coreflow_private.session_document_active()
    or not coreflow_private.autorise(p.entreprise_id,p.site_id,null,'modeles','G') then
    raise exception 'Bibliothèque hors périmètre' using errcode='42501';
  end if;
  if p_type is null or p_type not in ('DFMEA','PFMEA') or p_genre is null or p_genre not in ('risk','template')
    or coalesce(length(v_reference),0) not between 1 and 200 or jsonb_typeof(p_contenu) is distinct from 'object'
    or octet_length(p_contenu::text)>500000 then
    raise exception 'Entrée de bibliothèque invalide' using errcode='22023';
  end if;
  perform 1 from public.entreprise where id=p.entreprise_id for update;
  if not coreflow_private.autorise(p.entreprise_id,p.site_id,null,'modeles','G') then
    raise exception 'Bibliothèque hors périmètre' using errcode='42501';
  end if;
  insert into public.bibliotheque_amdec(entreprise_id,nom,famille_processus,statut)
    values(p.entreprise_id,'Q-NEXUS AMDEC',p_type,'actif') on conflict(entreprise_id,nom,famille_processus) do nothing;
  select id into strict b from public.bibliotheque_amdec
    where entreprise_id=p.entreprise_id and nom='Q-NEXUS AMDEC' and famille_processus=p_type;

  if p_genre='risk' then
    insert into public.entree_generique(bibliotheque_id,entreprise_id,type,reference,revision,contenu,statut)
      select b,p.entreprise_id,'mode',v_reference,coalesce(max(g.revision),0)+1,
        p_contenu - array['grid','source','fn'] || '{"grid":null,"source":null}'::jsonb,'publie'
      from public.entree_generique g where g.bibliotheque_id=b and g.reference=btrim(p_titre)
      returning id into resultat;
  else
    insert into public.modele_amdec(bibliotheque_id,entreprise_id,reference,type,version,contenu,statut)
      select b,p.entreprise_id,v_reference,p_type,coalesce(max(m.version),0)+1,p_contenu,'publie'
      from public.modele_amdec m where m.bibliotheque_id=b and m.reference=btrim(p_titre)
      returning id into resultat;
  end if;
  return resultat;
end $$;
revoke all on function public.amdec_catalogue(uuid,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.amdec_catalogue(uuid,text,text,text,jsonb) to authenticated;
