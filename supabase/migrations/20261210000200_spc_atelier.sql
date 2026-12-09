create function public.spc_atelier(p_projet uuid, p_configuration uuid default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare suivis jsonb; groupes jsonb; lignes jsonb; ordres jsonb; alertes jsonb; causes jsonb; publiables jsonb; evenements jsonb;
begin
  if not coreflow_private.session_document_active() or not coreflow_private.lit_projet(p_projet,'spc') then
    raise exception 'spc_access_denied' using errcode='42501';
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'chart',c.type_carte,'reference',c.reference_statistique,
      'revision',r.designation,'lower',r.lsl,'upper',r.usl,'sigma',c.limites->'sigmaWithin','unit',r.unite,'size',c.effectif,'date',c.date_effet,'station',s.poste_id,
      'operation',s.operation_id,'active',c.statut='active') order by c.date_effet desc),'[]')
    into suivis from public.configuration_spc c join public.suivi_spc s on s.id=c.suivi_id
    join public.revision_caracteristique r on r.id=c.revision_caracteristique_id where c.projet_id=p_projet;
  select coalesce(jsonb_agg(jsonb_build_object('id',g.id,'date',g.date_mesure,'result',g.resultat_serveur)
      order by g.date_mesure,g.id),'[]') into groupes from (
    select g.id,g.date_mesure,o.resultat_serveur from public.sous_groupe g
    join public.operation_sync o on o.uuid=g.operation_sync_id where g.configuration_id=p_configuration
      and g.projet_id=p_projet order by g.date_mesure desc,g.id desc limit 150
  ) g;
  select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'method',l.methode,'reaction',l.reaction,
      'instrument',l.instrument_id,'label',i.code,'frequency',l.frequence)
      order by v.numero desc,l.id),'[]')
    into lignes from public.ligne_controle l join public.version_document v on v.id=l.version_id
    join public.configuration_spc c on c.id=p_configuration and c.revision_caracteristique_id=l.revision_caracteristique_id
    join public.suivi_spc s on s.id=c.suivi_id and s.operation_id=l.operation_id and s.poste_id=l.poste_id
    join public.instrument i on i.id=l.instrument_id
    where l.projet_id=p_projet and v.statut='publie' and coreflow_private.lit_version(v.id)
      and coreflow_private.spc_plan_applicable(v.id,now())
      and (c.version_plan_id is null or c.version_plan_id=v.id);
  select coalesce(jsonb_agg(jsonb_build_object('id',l.id,'label',r.designation,'station',l.poste_id,
      'operation',l.operation_id,'size',l.echantillon,'type',r.type,'plan',l.version_id)
      order by r.designation,l.id),'[]') into publiables
  from public.ligne_controle l join public.version_document v on v.id=l.version_id
  join public.revision_caracteristique r on r.id=l.revision_caracteristique_id
  where l.projet_id=p_projet and v.statut='publie' and coreflow_private.lit_version(v.id)
    and coreflow_private.spc_plan_applicable(v.id,now())
    and not exists (select 1 from public.version_document v2 where v2.document_id=v.document_id
      and v2.statut='publie' and v2.numero>v.numero and coreflow_private.spc_plan_applicable(v2.id,now()));
  select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'code',o.code,'lot',o.lot) order by o.code),'[]')
    into ordres from public.ordre_fabrication o where o.projet_id=p_projet;
  select coalesce(jsonb_agg(jsonb_build_object('id',a.id,'group',a.groupe_id,'code',a.regle,'state',a.etat,
      'date',a.date_confirmation,'plan',l.reaction,'reaction',reaction.action) order by a.date_confirmation desc),'[]')
    into alertes from (
      select a.* from public.alerte a join public.sous_groupe g on g.id=a.groupe_id
      where g.configuration_id=p_configuration and a.projet_id=p_projet order by a.date_confirmation desc limit 50
    ) a join public.sous_groupe g on g.id=a.groupe_id
    join public.ligne_controle l on l.id=g.ligne_id
    left join lateral (select r.action from public.reaction r where r.alerte_id=a.id
      and coreflow_private.lit_projet(p_projet,'reaction') order by r.date_reaction desc limit 1) reaction on true;
  select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'line',q.line,'risk',q.risk,'priority',q.ap,
      'mode',q.mode,'cause',q.cause,'control',q.control,'type',q.type,'reaction',q.reaction,
      'actions',q.actions) order by case q.ap when 'H' then 1 when 'M' then 2 else 3 end,q.id),'[]')
    into causes from (
      select distinct c.id, l.id as line, r.id as risk, r.ap, m.description as mode, z.description as cause,
        c.description as control, c.type, l.reaction,
        (select count(*) from public.action_amdec a where a.risque_id=r.id) as actions
      from public.configuration_spc cfg join public.suivi_spc s on s.id=cfg.suivi_id
      join public.ligne_controle l on l.revision_caracteristique_id=cfg.revision_caracteristique_id
        and l.operation_id=s.operation_id and l.poste_id=s.poste_id
      join public.source_controle lc on lc.ligne_id=l.id
      join public.controle_amdec c on c.id=lc.controle_amdec_id and c.projet_id=p_projet
      join public.risque r on r.id=c.risque_id
      join public.mode_defaillance m on m.id=r.mode_id
      join public.cause z on z.id=r.cause_id
      where cfg.id=p_configuration and cfg.projet_id=p_projet
        and coreflow_private.lit_projet(p_projet,'amdec') and coreflow_private.lit_version(r.version_id)
        and coreflow_private.lit_version(l.version_id)
        and exists(select 1 from public.sous_groupe g join public.alerte a on a.groupe_id=g.id
          where g.configuration_id=cfg.id and g.ligne_id=l.id)
      limit 20
    ) q;
  select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'group',q.objet,'date',q.date_evenement,
    'type',q.apres->>'type','note',q.motif,'reading',q.apres->'reading','value',q.apres->'value')
    order by q.date_evenement desc),'[]') into evenements from (
      select a.* from public.audit_log a join public.sous_groupe g on g.id::text=a.objet
      where a.action='spc.evenement' and g.configuration_id=p_configuration and g.projet_id=p_projet
      order by a.id desc limit 100
    ) q;
  return jsonb_build_object('configs',suivis,'groups',groupes,'lines',lignes,'orders',ordres,
    'alerts',alertes,'causes',causes,'configurable',publiables,'events',evenements);
end $$;

revoke all on function public.spc_atelier(uuid,uuid) from public, anon, authenticated;
grant execute on function public.spc_atelier(uuid,uuid) to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname='supabase_realtime')
    and not exists (select 1 from pg_publication_tables where pubname='supabase_realtime'
      and schemaname='public' and tablename='sous_groupe') then
    alter publication supabase_realtime add table public.sous_groupe;
  end if;
end $$;
