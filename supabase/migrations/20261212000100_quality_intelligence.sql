-- Read-only evaluation of the same applicability and domain invariants as SPC activation.
create function public.qualite_contexte_spc(
  p_entreprise uuid, p_site uuid, p_projet uuid, p_configuration uuid, p_ligne uuid, p_date timestamptz
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  c public.configuration_spc;
  l public.ligne_controle;
  domaine text;
  applicable boolean;
begin
  if not coreflow_private.session_document_active() or not exists (
    select 1 from public.projet p where p.id=p_projet and p.site_id=p_site and p.entreprise_id=p_entreprise
      and coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'spc','R')
      and coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'plan','R')
  ) then
    raise exception 'quality_scope_denied' using errcode='42501';
  end if;

  select * into c from public.configuration_spc where id=p_configuration and projet_id=p_projet;
  select * into l from public.ligne_controle where id=p_ligne and projet_id=p_projet and site_id=p_site
    and coreflow_private.lit_version(version_id);

  if c.id is null or l.id is null or p_date is null or not isfinite(p_date)
    or not exists (select 1 from public.sous_groupe g where g.projet_id=p_projet
      and g.configuration_id=c.id and g.ligne_id=l.id) then
    return jsonb_build_object('plan','insufficient','domain','insufficient','revision','insufficient');
  end if;

  if c.statut <> 'active' or c.date_effet > p_date then
    return jsonb_build_object('plan','not-applicable','domain','not-applicable','revision','not-applicable');
  end if;

  applicable := coalesce(coreflow_private.spc_plan_applicable(l.version_id,p_date),false)
    and (c.version_plan_id is null or c.version_plan_id=l.version_id);
  if applicable then
    begin
      domaine := coreflow_private.plan_domaine_msa_applicable(l.id,p_date);
    exception when check_violation then
      domaine := null;
    end;
  end if;

  return jsonb_build_object(
    'plan',case when c.version_plan_id is null then 'insufficient' when applicable then 'pass' else 'fail' end,
    'domain',case when domaine is null or c.domaine_msa is null then 'insufficient'
                  when domaine=c.domaine_msa then 'pass' else 'fail' end,
    'revision',case when l.revision_caracteristique_id=c.revision_caracteristique_id then 'pass' else 'fail' end
  );
end $$;

revoke all on function public.qualite_contexte_spc(uuid,uuid,uuid,uuid,uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.qualite_contexte_spc(uuid,uuid,uuid,uuid,uuid,timestamptz) to authenticated;
