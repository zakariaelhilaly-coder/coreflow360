-- AMD-06 : rattacher un écart à un risque projeté de la version approuvée.
create function public.amdec_ecart_options(p_version uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare p public.projet;
begin
  select pr.* into p from public.version_document v join public.etude_amdec e on e.document_id=v.document_id
    join public.projet pr on pr.id=e.projet_id where v.id=p_version and v.statut in ('approuve','publie');
  if p.id is null or not coreflow_private.session_document_active()
    or not coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'amdec','R')
    or not coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'ecart','C') then
    return jsonb_build_object('risks','[]'::jsonb,'stations','[]'::jsonb);
  end if;
  return jsonb_build_object(
    'risks',(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'label',m.description) order by m.description),'[]')
      from public.risque r join public.mode_defaillance m on m.id=r.mode_id and m.version_id=r.version_id
      where r.version_id=p_version and r.projet_id=p.id),
    'stations',(select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'label',s.code) order by s.code),'[]')
      from public.poste s where s.site_id=p.site_id and s.statut='actif')
  );
end $$;

create function public.amdec_ecart_creer(p_version uuid,p_risque uuid,p_poste uuid,p_description text)
returns uuid language plpgsql security definer set search_path='' as $$
declare options jsonb; p public.projet; resultat uuid;
begin
  options := public.amdec_ecart_options(p_version);
  if not exists (select 1 from jsonb_array_elements(options->'risks') x where x->>'id'=p_risque::text)
    or not exists (select 1 from jsonb_array_elements(options->'stations') x where x->>'id'=p_poste::text) then
    raise exception 'Écart hors périmètre' using errcode='42501';
  end if;
  if coalesce(length(btrim(p_description)),0) not between 1 and 4000 then
    raise exception 'Description invalide' using errcode='22023';
  end if;
  select pr.* into strict p from public.version_document v join public.projet pr on pr.id=v.projet_id where v.id=p_version;
  insert into public.non_conformite(projet_id,site_id,poste_id,risque_id,description,etat)
    values(p.id,p.site_id,p_poste,p_risque,btrim(p_description),'ouverte') returning id into resultat;
  return resultat;
end $$;
revoke all on function public.amdec_ecart_options(uuid),public.amdec_ecart_creer(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.amdec_ecart_options(uuid),public.amdec_ecart_creer(uuid,uuid,uuid,text) to authenticated;
