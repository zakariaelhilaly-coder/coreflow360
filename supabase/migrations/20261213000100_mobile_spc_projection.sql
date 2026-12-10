-- Read-only shop-floor snapshot. Confirmation remains in confirmer-spc / spc_confirmer.
create function public.mobile_preparer_spc(p_projet uuid,p_configuration uuid,p_ligne uuid,p_ordre uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  p public.projet;
  c public.configuration_spc;
  s public.suivi_spc;
  l public.ligne_controle;
  r public.revision_caracteristique;
  i public.instrument;
  instant timestamptz:=now();
  domaine_plan text;
  preuve jsonb;
begin
  select * into p from public.projet where id=p_projet;
  if not coreflow_private.session_document_active() or p.id is null
    or not coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'spc','C')
    or not coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'spc','R') then
    raise exception 'mobile_scope_denied' using errcode='42501';
  end if;
  select * into c from public.configuration_spc where id=p_configuration and projet_id=p.id
    and statut='active' and date_effet<=instant;
  select * into s from public.suivi_spc where id=c.suivi_id and projet_id=p.id and site_id=p.site_id;
  select * into l from public.ligne_controle where id=p_ligne and projet_id=p.id and site_id=p.site_id
    and revision_caracteristique_id=c.revision_caracteristique_id and operation_id=s.operation_id
    and poste_id=s.poste_id and coreflow_private.lit_version(version_id);
  if l.id is null or nullif(btrim(c.domaine_msa),'') is null
    or not coreflow_private.spc_plan_applicable(l.version_id,instant)
    or (c.version_plan_id is not null and c.version_plan_id<>l.version_id)
    or not exists (select 1 from public.ordre_fabrication where id=p_ordre and projet_id=p.id) then
    raise exception 'mobile_selection_unavailable' using errcode='23514';
  end if;
  if exists(select 1 from public.configuration_spc where suivi_id=s.id and statut='active'
    and date_effet<=instant and date_effet>c.date_effet) then
    raise exception 'mobile_selection_unavailable' using errcode='23514';
  end if;
  domaine_plan:=coreflow_private.plan_domaine_msa_applicable(l.id,instant);
  if domaine_plan is not null and domaine_plan<>c.domaine_msa then
    raise exception 'mobile_selection_unavailable' using errcode='23514';
  end if;
  select * into r from public.revision_caracteristique where id=l.revision_caracteristique_id and projet_id=p.id;
  select * into i from public.instrument where id=l.instrument_id and site_id=p.site_id;
  preuve:=coreflow_private.msa_qualification(i.id,p.id,r.id,l.methode,c.domaine_msa,instant,true);
  return jsonb_build_object(
    'scope',jsonb_build_object('actor',auth.uid(),'company',p.entreprise_id,'site',p.site_id,'project',p.id),
    'configuration',c.id,'revision',r.id,'instrument',i.id,'line',l.id,'order',p_ordre,
    'station',s.poste_id,'planVersion',l.version_id,'instrumentCode',i.code,'characteristic',r.designation,
    'method',l.methode,'domain',c.domaine_msa,'reaction',l.reaction,'frequency',l.frequence,'evaluatedAt',instant,
    'chart',c.type_carte,'engine',c.version_moteur,'size',c.effectif,'unit',r.unite,'reference',c.limites,'rules',c.regles,
    'qualification',jsonb_build_object('status',preuve->'status','reason',preuve->'reason','calibration',preuve->'calibration',
      'study',preuve->'study','version',preuve->'version','calibrationExpiresAt',preuve->'calibrationExpiresAt',
      'studyExpiresAt',preuve->'studyExpiresAt','restrictions',preuve->'restrictions')
  );
end $$;
revoke all on function public.mobile_preparer_spc(uuid,uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.mobile_preparer_spc(uuid,uuid,uuid,uuid) to authenticated;
