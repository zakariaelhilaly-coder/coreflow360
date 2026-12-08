-- AMD-03 : versions importées et validées dans le référentiel existant.
create function public.amdec_grille(p_projet uuid, p_donnees jsonb, p_valider uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare p public.projet; g public.grille_cotation; donnees jsonb; source text; resultat uuid;
begin
  select * into p from public.projet where id=p_projet;
  if p.id is null or not coreflow_private.session_document_active()
    or not coreflow_private.autorise(p.entreprise_id,p.site_id,null,'modeles','G') then
    raise exception 'Gestion de grille hors périmètre' using errcode='42501';
  end if;
  perform 1 from public.entreprise where id=p.entreprise_id for update;
  if not coreflow_private.autorise(p.entreprise_id,p.site_id,null,'modeles','G') then
    raise exception 'Gestion de grille hors périmètre' using errcode='42501';
  end if;
  donnees := p_donnees;
  if p_valider is not null then
    select * into g from public.grille_cotation where id=p_valider and entreprise_id=p.entreprise_id and type='action-priority-v1';
    if g.id is null or g.contenu->>'status' is distinct from 'pending'
      or exists (select 1 from public.grille_cotation v where v.entreprise_id=p.entreprise_id
        and v.type='action-priority-v1' and v.contenu->>'validated_from'=g.id::text) then
      raise exception 'Grille indisponible ou déjà validée' using errcode='23514';
    end if;
    donnees := g.contenu->'data';
  end if;
  source := btrim(donnees->>'source');
  if jsonb_typeof(donnees) is distinct from 'object' or donnees->>'format' is distinct from 'action-priority-v1'
    or coalesce(length(source),0) not between 1 and 200
    or jsonb_typeof(donnees->'entries') is distinct from 'array' or jsonb_array_length(donnees->'entries')<>1000
    or octet_length(donnees::text)>120000 then
    raise exception 'Grille AP invalide' using errcode='22023';
  end if;
  if exists (select 1 from jsonb_array_elements(donnees->'entries') x
    where coalesce(x->>'s','') !~ '^([1-9]|10)$' or coalesce(x->>'o','') !~ '^([1-9]|10)$'
      or coalesce(x->>'d','') !~ '^([1-9]|10)$' or coalesce(x->>'ap','') not in ('H','M','L')
      or jsonb_typeof(x->'s')<>'number' or jsonb_typeof(x->'o')<>'number' or jsonb_typeof(x->'d')<>'number')
    or 1000 <> (select count(distinct (x->>'s',x->>'o',x->>'d')) from jsonb_array_elements(donnees->'entries') x) then
    raise exception 'Triplets AP incomplets ou dupliqués' using errcode='22023';
  end if;

  insert into public.grille_cotation (entreprise_id,client,type,version,contenu)
  select p.entreprise_id,source,'action-priority-v1',coalesce(max(v.version),0)+1,
    jsonb_build_object('data',donnees,'status',case when p_valider is null then 'pending' else 'validated' end,
      'validated_from',p_valider,'actor',auth.uid())
  from public.grille_cotation v where v.entreprise_id=p.entreprise_id and v.client=source and v.type='action-priority-v1'
  returning id into resultat;
  return resultat;
end $$;
revoke all on function public.amdec_grille(uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.amdec_grille(uuid,jsonb,uuid) to authenticated;
