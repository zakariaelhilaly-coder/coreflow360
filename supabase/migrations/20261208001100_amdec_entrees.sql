-- AMD-05 : articles indépendants, révisés et conservés après publication.
create function public.amdec_entrees(p_projet uuid,p_type text)
returns table(id uuid,genre text,titre text,revision integer,texte text)
language plpgsql stable security definer set search_path='' as $$
declare p public.projet;
begin
  select * into p from public.projet where projet.id=p_projet;
  if p.id is null or not coreflow_private.session_document_active()
    or not (coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'amdec','R')
      or coreflow_private.autorise(p.entreprise_id,p.site_id,null,'modeles','G')) then
    raise exception 'Bibliothèque hors périmètre' using errcode='42501';
  end if;
  return query select e.id,e.type,e.contenu->>'titre',e.revision,e.contenu->>'texte'
    from public.entree_generique e join public.bibliotheque_amdec b on b.id=e.bibliotheque_id
    where e.entreprise_id=p.entreprise_id and b.famille_processus=p_type and e.statut='publie'
      and e.contenu->>'format'='amdec-article-v1' order by e.type,e.reference,e.revision desc limit 500;
end $$;

create function public.amdec_entree_publier(p_projet uuid,p_type text,p_genre text,p_titre text,p_texte text)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.projet; b uuid; cle text; resultat uuid;
begin
  select * into p from public.projet where id=p_projet;
  if p.id is null or not coreflow_private.session_document_active()
    or not coreflow_private.autorise(p.entreprise_id,p.site_id,null,'modeles','G') then
    raise exception 'Bibliothèque hors périmètre' using errcode='42501';
  end if;
  if p_type is null or p_type not in ('DFMEA','PFMEA') or p_genre is null or p_genre not in ('mode','cause','effet','controle','action')
    or coalesce(length(btrim(p_titre)),0) not between 1 and 200 or coalesce(length(btrim(p_texte)),0) not between 1 and 200 then
    raise exception 'Article AMDEC invalide' using errcode='22023';
  end if;
  perform 1 from public.entreprise where id=p.entreprise_id for update;
  if not coreflow_private.autorise(p.entreprise_id,p.site_id,null,'modeles','G') then
    raise exception 'Bibliothèque hors périmètre' using errcode='42501';
  end if;
  cle := p_genre||':'||lower(btrim(p_titre));
  insert into public.bibliotheque_amdec(entreprise_id,nom,famille_processus,statut)
    values(p.entreprise_id,'Q-NEXUS AMDEC',p_type,'actif') on conflict(entreprise_id,nom,famille_processus) do nothing;
  select id into strict b from public.bibliotheque_amdec
    where entreprise_id=p.entreprise_id and nom='Q-NEXUS AMDEC' and famille_processus=p_type;
  insert into public.entree_generique(bibliotheque_id,entreprise_id,type,reference,revision,contenu,statut)
    select b,p.entreprise_id,p_genre,cle,coalesce(max(e.revision),0)+1,
      jsonb_build_object('format','amdec-article-v1','titre',btrim(p_titre),'texte',btrim(p_texte)),'publie'
    from public.entree_generique e where e.bibliotheque_id=b and e.reference=cle
    returning id into resultat;
  return resultat;
end $$;
revoke all on function public.amdec_entrees(uuid,text),public.amdec_entree_publier(uuid,text,text,text,text) from public,anon,authenticated;
grant execute on function public.amdec_entrees(uuid,text),public.amdec_entree_publier(uuid,text,text,text,text) to authenticated;
