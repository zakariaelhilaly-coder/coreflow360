-- One evidence resolver. Each entry point enforces its own authorization before calling it.
create function coreflow_private.msa_resoudre_preuves(
  p_instrument uuid, p_projet uuid, p_revision uuid, p_methode text, p_domaine text, p_date timestamptz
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
    where i.id=p_instrument;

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


create or replace function coreflow_private.msa_qualification(
  p_instrument uuid, p_projet uuid, p_revision uuid, p_methode text, p_domaine text, p_date timestamptz, p_usage_spc boolean
) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not coreflow_private.session_document_active() or not exists (
    select 1 from public.projet p where p.id=p_projet and
      (case when p_usage_spc then coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'spc','C')
        else coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'msa','R') end)
  ) then raise exception 'msa_access_denied' using errcode='42501'; end if;
  return coreflow_private.msa_resoudre_preuves(p_instrument,p_projet,p_revision,p_methode,p_domaine,p_date);
end $$;

-- Plan R serves the workstation view. The Plan RPCs retain their U/V checks for
-- manual qualification and decisions. This adapter cannot be called by API roles.
create function coreflow_private.msa_qualification_plan(
  p_instrument uuid, p_projet uuid, p_revision uuid, p_methode text, p_domaine text, p_date timestamptz
) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if not coreflow_private.session_document_active() or not exists (
    select 1 from public.projet p
    join public.revision_caracteristique r on r.id=p_revision and r.projet_id=p.id and r.statut in ('approuve','publie')
    join public.instrument i on i.id=p_instrument and i.site_id=p.site_id
    where p.id=p_projet and coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'plan','R')
  ) then raise exception 'msa_plan_access_denied' using errcode='42501'; end if;
  return coreflow_private.msa_resoudre_preuves(p_instrument,p_projet,p_revision,p_methode,p_domaine,p_date);
end $$;

-- NULL means an untracked legacy plan. An applicable tracked version must
-- resolve to exactly one frozen source row with a nonempty canonical domain.
create function coreflow_private.plan_domaine_msa_applicable(p_ligne uuid,p_date timestamptz)
returns text language plpgsql stable security definer set search_path='' as $$
declare l public.ligne_controle; suivi boolean; occurrences bigint; domaine text;
begin
  select * into l from public.ligne_controle where id=p_ligne;
  if l.id is null or p_date is null or not isfinite(p_date) or not coreflow_private.spc_plan_applicable(l.version_id,p_date) then
    raise exception 'spc_invalid_baseline_context' using errcode='23514';
  end if;
  if to_regclass('public.plan_publication') is null then return null; end if;
  execute 'select exists(select 1 from public.plan_publication where version_id=$1 and projet_id=$2)'
    into suivi using l.version_id,l.projet_id;
  if not suivi then return null; end if;
  execute $sql$
    select count(*),min(case when jsonb_typeof(row_data->'msaDomain')='string' then row_data->>'msaDomain' end)
    from coreflow_private.plan_contenu c
    join public.source_controle s on s.ligne_id=$2 and s.projet_id=$3
    cross join lateral jsonb_array_elements(c.snapshot->'rows') row_data
    where c.version_id=$1 and row_data->>'source'=s.controle_amdec_id::text
  $sql$ into occurrences,domaine using l.version_id,l.id,l.projet_id;
  if occurrences<>1 or nullif(btrim(domaine),'') is null then
    raise exception 'spc_plan_msa_domain_missing_or_ambiguous' using errcode='23514';
  end if;
  return domaine;
end $$;

revoke all on function coreflow_private.msa_resoudre_preuves(uuid,uuid,uuid,text,text,timestamptz),
  coreflow_private.msa_qualification_plan(uuid,uuid,uuid,text,text,timestamptz),
  coreflow_private.plan_domaine_msa_applicable(uuid,timestamptz)
from public,anon,authenticated,service_role;
create or replace function public.spc_activer(p_acteur uuid, p_session uuid, p_ligne uuid, p_reference jsonb,
  p_regles jsonb, p_reference_nom text, p_domaine text, p_decision text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  l public.ligne_controle; p public.projet; r public.revision_caracteristique;
  suivi uuid; configuration uuid; domaine_plan text;
begin
  select * into l from public.ligne_controle where id=p_ligne;
  select * into p from public.projet where id=l.projet_id;
  if p.id is null or not exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_acteur
    and (s.not_after is null or now()<s.not_after)) then
    raise exception 'spc_access_denied' using errcode='42501';
  end if;
  perform 1 from public.membre_entreprise where entreprise_id=p.entreprise_id
    and utilisateur_id=p_acteur and statut='actif' for share;
  if not found or not coreflow_private.autorise_acteur(p_acteur,p.entreprise_id,p.site_id,p.id,'spc','U') then
    raise exception 'spc_access_denied' using errcode='42501';
  end if;
  select * into r from public.revision_caracteristique where id=l.revision_caracteristique_id;
  if not coreflow_private.spc_plan_applicable(l.version_id,now())
    or (r.type='variable') is distinct from (p_reference->>'chart' in ('Xbar-R','Xbar-S','I-MR'))
    or (p_reference->>'size')::int is distinct from l.echantillon
    or nullif(btrim(p_reference_nom),'') is null or nullif(btrim(p_domaine),'') is null then
    raise exception 'spc_invalid_baseline_context' using errcode='23514';
  end if;
  domaine_plan:=coreflow_private.plan_domaine_msa_applicable(l.id,now());
  if domaine_plan is not null and p_domaine is distinct from domaine_plan then
    raise exception 'spc_plan_msa_domain_mismatch' using errcode='23514';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(r.caracteristique_id::text||l.operation_id::text||l.poste_id::text,8009));
  insert into public.suivi_spc(projet_id,site_id,caracteristique_id,operation_id,poste_id)
    values(p.id,p.site_id,r.caracteristique_id,l.operation_id,l.poste_id)
    on conflict (caracteristique_id,operation_id,poste_id) do nothing;
  select id into strict suivi from public.suivi_spc where caracteristique_id=r.caracteristique_id
    and operation_id=l.operation_id and poste_id=l.poste_id;
  if exists(select 1 from public.configuration_spc where suivi_id=suivi and statut='active')
    and nullif(btrim(p_decision),'') is null then
    raise exception 'spc_comparability_decision_required' using errcode='23514';
  end if;
  insert into public.configuration_spc(suivi_id,projet_id,revision_caracteristique_id,type_carte,
    limites,regles,effectif,version_moteur,reference_statistique,date_effet,statut,domaine_msa,version_plan_id,decision_comparabilite)
    values(suivi,p.id,r.id,p_reference->>'chart',p_reference,p_regles,(p_reference->>'size')::int,
      p_reference->>'version',p_reference_nom,clock_timestamp(),'active',p_domaine,l.version_id,p_decision)
    returning id into configuration;
  insert into public.audit_log(utilisateur_id,action,objet,motif,apres)
    values(p_acteur,'spc.activation',configuration::text,p_decision,jsonb_build_object('plan',l.version_id,'reference',p_reference_nom));
  return configuration;
end $$;
