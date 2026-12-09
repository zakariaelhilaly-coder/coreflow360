create or replace function public.msa_entree_analyse(p_etude uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare e public.etude_msa; demande jsonb; valide boolean; mesures jsonb;
begin
  e := coreflow_private.msa_etude_autorisee(p_etude,'U');
  if not exists(select 1 from public.version_document where id=e.version_id and statut='brouillon') then
    raise exception 'msa_immutable' using errcode='23514';
  end if;

  case e.methode
  when 'biais', 'stabilite' then
    -- Coded trial is the time sequence for one specimen and one operator.
    select count(distinct (piece,operateur_id))=1 and min(repetition)=1 and max(repetition)=count(*)
      and bool_and(valeur is not null) and (e.methode='stabilite' or
        (count(reference)=count(*) and count(distinct (reference::numeric))=1)),
      jsonb_build_object('method',e.methode,'values',jsonb_agg(valeur order by repetition),
        'reference',case when e.methode='biais' then min(reference::numeric) end)
      into valide,demande from public.mesure_msa where msa_id=e.id;
    if valide is distinct from true then raise exception 'msa_order_or_reference_invalid' using errcode='22023'; end if;
  when 'linearite' then
    select count(distinct operateur_id)=1 and bool_and(valeur is not null and reference is not null),
      jsonb_build_object('method',e.methode,'rows',jsonb_agg(jsonb_build_object('reference',reference::numeric,'value',valeur)
        order by piece,repetition))
      into valide,demande from public.mesure_msa where msa_id=e.id;
    if valide is distinct from true then raise exception 'msa_linearity_design_invalid' using errcode='22023'; end if;
  else
    select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('part',piece,'operator',operateur_id,'trial',repetition,
      'value',valeur,'result',resultat,'reference',reference)) order by piece,operateur_id,repetition)
      into mesures from public.mesure_msa where msa_id=e.id;
    demande:=jsonb_build_object('method',e.methode,'rows',coalesce(mesures,'[]'::jsonb),'tolerance',e.tolerance_msa);
  end case;
  return jsonb_build_object('revision',e.revision_msa,'request',demande);
end $$;
