create function public.msa_importer_mesures(p_etude uuid,p_revision integer,p_mesures jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare m jsonb; revision integer:=p_revision;
begin
  if jsonb_typeof(p_mesures) is distinct from 'array' or jsonb_array_length(p_mesures) not between 1 and 500 then
    raise exception 'msa_invalid_import' using errcode='22023';
  end if;
  if jsonb_array_length(p_mesures) <> (select count(distinct (btrim(value->>'part'), value->>'operator',value->>'trial'))
      from jsonb_array_elements(p_mesures)) then
    raise exception 'msa_duplicate_import_coordinate' using errcode='22023';
  end if;
  for m in select value from jsonb_array_elements(p_mesures) loop
    revision:=public.msa_sauver_mesure(p_etude,revision,m->>'part',(m->>'operator')::uuid,
      (m->>'trial')::integer,(m->>'value')::numeric,m->>'result',m->>'reference',m->>'reason');
  end loop;
  return revision;
end $$;
revoke all on function public.msa_importer_mesures(uuid,integer,jsonb) from public,anon,authenticated;
grant execute on function public.msa_importer_mesures(uuid,integer,jsonb) to authenticated;
