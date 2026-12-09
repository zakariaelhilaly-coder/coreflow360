-- Shared resolver. The SPC-only path is private and consumes the operator context.
create function coreflow_private.msa_qualification(
  p_instrument uuid, p_projet uuid, p_revision uuid, p_methode text, p_domaine text, p_date timestamptz, p_usage_spc boolean
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  inst public.instrument%rowtype;
  cal public.etalonnage%rowtype;
  etude public.etude_msa%rowtype;
  evaluation timestamptz := coalesce(p_date, now());
  code text := 'preuve_insuffisante';
  motif text := 'configuration_manquante';
  version_etude uuid;
begin
  select i.* into inst from public.instrument i
    join public.projet p on p.id=p_projet and p.site_id=i.site_id
    join public.revision_caracteristique r on r.id=p_revision and r.projet_id=p.id
    where i.id=p_instrument and coreflow_private.session_document_active()
      and (case when p_usage_spc then coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'spc','C')
        else coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'msa','R') end);

  if not found then raise exception 'msa_access_denied' using errcode='42501'; end if;
  if not isfinite(evaluation) then raise exception 'msa_invalid_date' using errcode='22023'; end if;

  if inst.statut_operationnel in ('maintenance','hors_service') then
    code := 'refuse'; motif := 'instrument_indisponible';
  elsif inst.statut_operationnel = 'disponible'
    and nullif(btrim(p_methode),'') is not null and nullif(btrim(p_domaine),'') is not null then
    if inst.etalonnage_applicable then
      select e.* into cal from public.etalonnage e where e.instrument_id=inst.id and e.date_effet<=evaluation
        order by e.date_effet desc,(e.decision='refuse') desc,e.echeance,e.id limit 1;
    end if;
    if inst.msa_applicable then
      select m.* into etude from public.etude_msa m
        join public.version_document v on v.id=m.version_id and v.statut in ('approuve','publie')
        where m.instrument_id=inst.id and m.projet_id=p_projet and m.revision_caracteristique_id=p_revision
          and m.methode_mesure=p_methode and m.domaine_validite=p_domaine and m.date_effet<=evaluation
        order by m.date_effet desc,
          case m.decision when 'refuse' then 0 when 'en_attente' then 1 when 'conditionnel' then 2 else 3 end,
          m.echeance nulls last,m.id limit 1;
    end if;

    version_etude := etude.version_id;
    if (not inst.etalonnage_applicable or not inst.msa_applicable)
      and nullif(btrim(inst.justification_non_applicabilite),'') is null then
      motif := 'justification_manquante';
    elsif (inst.etalonnage_applicable and cal.id is null) or (inst.msa_applicable and etude.id is null) then
      motif := 'preuve_manquante';
    elsif cal.decision='refuse' or etude.decision='refuse' then
      code := 'refuse'; motif := 'decision_negative';
    elsif cal.echeance <= evaluation or etude.echeance <= evaluation then
      code := 'expire'; motif := 'date_echeance_atteinte';
    elsif inst.msa_applicable and etude.decision='en_attente' then
      motif := 'decision_manquante';
    elsif etude.decision='conditionnel' or nullif(btrim(etude.restrictions),'') is not null then
      code := 'conditionnel'; motif := 'verification_humaine_requise';
    elsif not inst.msa_applicable and not inst.etalonnage_applicable then
      code := 'non_applicable'; motif := 'derogation_documentee';
    else
      code := 'accepte'; motif := 'preuves_valides';
    end if;
  end if;

  return jsonb_build_object('status',code,'reason',motif,'evaluatedAt',evaluation,
    'instrument',inst.id,'site',inst.site_id,'project',p_projet,'revision',p_revision,
    'measurementMethod',p_methode,'domain',p_domaine,'calibration',cal.id,
    'calibrationExpiresAt',cal.echeance,'study',etude.id,'version',version_etude,
    'studyExpiresAt',etude.echeance,'restrictions',etude.restrictions,
    'exemption',case when not inst.msa_applicable or not inst.etalonnage_applicable
      then inst.justification_non_applicabilite end,'automatic',code='accepte');
end $$;

revoke all on function coreflow_private.msa_qualification(uuid,uuid,uuid,text,text,timestamptz,boolean)
  from public, anon, authenticated, service_role;

create or replace function public.msa_qualification(
  p_instrument uuid, p_projet uuid, p_revision uuid, p_methode text, p_domaine text, p_date timestamptz
) returns jsonb language sql stable security definer set search_path = '' as $$
  select coreflow_private.msa_qualification(p_instrument,p_projet,p_revision,p_methode,p_domaine,p_date,false);
$$;
