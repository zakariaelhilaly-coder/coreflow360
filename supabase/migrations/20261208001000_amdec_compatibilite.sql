-- AMD-01 : lecture des anciennes versions normalisées sans réécriture.
create function public.amdec_lire_normalise(p_version uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
  if not coreflow_private.session_document_active() or not exists (
    select 1 from public.version_document v join public.etude_amdec e on e.document_id=v.document_id
      where v.id=p_version and coreflow_private.lit_projet(v.projet_id,'amdec')
  ) then raise exception 'Version indisponible' using errcode='42501'; end if;
  return jsonb_build_object(
    'structure', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]') from public.structure_amdec t where t.version_id=p_version),
    'functions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]') from public.fonction t where t.version_id=p_version),
    'modes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]') from public.mode_defaillance t where t.version_id=p_version),
    'effects', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]') from public.effet t where t.version_id=p_version),
    'causes', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]') from public.cause t where t.version_id=p_version),
    'risks', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]') from public.risque t where t.version_id=p_version),
    'characteristics', (select coalesce(jsonb_agg(to_jsonb(t) order by t.risque_id,t.revision_caracteristique_id),'[]')
      from public.risque_caracteristique t join public.risque r on r.id=t.risque_id where r.version_id=p_version),
    'controls', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]')
      from public.controle_amdec t join public.risque r on r.id=t.risque_id where r.version_id=p_version),
    'actions', (select coalesce(jsonb_agg(to_jsonb(t) order by t.id),'[]')
      from public.action_amdec t join public.risque r on r.id=t.risque_id where r.version_id=p_version)
  );
end $$;
revoke all on function public.amdec_lire_normalise(uuid) from public,anon,authenticated;
grant execute on function public.amdec_lire_normalise(uuid) to authenticated;
