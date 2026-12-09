-- SPC confirmation is a service-only commit of an Edge-computed result.
alter table public.configuration_spc add column domaine_msa text;
alter table public.qualification_sous_groupe add column preuve_msa jsonb;

create function coreflow_private.figer_configuration_spc() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.statut = 'active' then
    raise exception 'Configuration SPC active immuable' using errcode = '23514';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
create trigger figer_configuration_spc before update or delete on public.configuration_spc
for each row execute function coreflow_private.figer_configuration_spc();

-- Use the Plan selector when its candidate is integrated. In the shared base, keep
-- existing published plans readable; publication history is unavailable there.
create function coreflow_private.spc_plan_applicable(p_version uuid,p_date timestamptz)
returns boolean language plpgsql stable set search_path='' as $$
declare version_plan public.version_document; applicable uuid; publication_trackee boolean;
begin
  select * into version_plan from public.version_document where id=p_version and statut='publie';
  if not found then return false; end if;
  if to_regprocedure('coreflow_private.plan_publication_applicable(uuid,timestamptz)') is null
    or to_regclass('public.plan_publication') is null then
    return true;
  end if;
  execute 'select exists (select 1 from public.plan_publication p join public.version_document v
    on v.id=p.version_id where v.document_id=$1)'
    into publication_trackee using version_plan.document_id;
  if not publication_trackee then return true; end if;
  execute 'select p.version_id from coreflow_private.plan_publication_applicable($1,$2) p'
    into applicable using version_plan.document_id,p_date;
  return applicable is not distinct from p_version;
end $$;
revoke all on function coreflow_private.spc_plan_applicable(uuid,timestamptz) from public,anon,authenticated,service_role;

create function coreflow_private.spc_acteur(p_configuration uuid, p_acteur uuid, p_session uuid)
returns public.configuration_spc
language plpgsql set search_path = '' as $$
declare c public.configuration_spc; p public.projet;
begin
  select * into c from public.configuration_spc where id=p_configuration;
  select * into p from public.projet where id=c.projet_id;
  if p.id is null or not exists (
    select 1 from auth.sessions s where s.id=p_session and s.user_id=p_acteur
      and (s.not_after is null or now() < s.not_after)
  ) then raise exception 'spc_access_denied' using errcode='42501'; end if;
  perform 1 from public.membre_entreprise where entreprise_id=p.entreprise_id
    and utilisateur_id=p_acteur and statut='actif' for share;
  if not found or not coreflow_private.autorise_acteur(p_acteur,p.entreprise_id,p.site_id,p.id,'spc','C') then
    raise exception 'spc_access_denied' using errcode='42501';
  end if;
  return c;
end $$;

create function coreflow_private.spc_historique(p_configuration uuid)
returns jsonb language sql stable set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',h.id,'date',h.date_mesure,'sample',
    coalesce(v.mesures,h.resultat_serveur->'sample'),'revision',v.revision)
    order by h.date_mesure,h.id),'[]'::jsonb)
  from (select g.id,g.date_mesure,o.resultat_serveur from public.sous_groupe g
    join public.operation_sync o on o.uuid=g.operation_sync_id
    where g.configuration_id=p_configuration order by g.date_mesure desc,g.id desc limit 15) h
  left join lateral (
    select jsonb_agg(m.valeur order by m.numero) as mesures,
      array_agg(m.id order by m.numero) as revision from public.mesure_spc m
    where m.groupe_id=h.id and not exists(select 1 from public.mesure_spc suivant where suivant.correction_de=m.id)
  ) v on true;
$$;
revoke all on function coreflow_private.spc_historique(uuid) from public,anon,authenticated,service_role;

create function public.spc_entree_confirmation(p_configuration uuid, p_acteur uuid, p_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare c public.configuration_spc; historique jsonb; r public.revision_caracteristique;
begin
  c := coreflow_private.spc_acteur(p_configuration,p_acteur,p_session);
  select * into strict r from public.revision_caracteristique where id=c.revision_caracteristique_id;
  historique := coreflow_private.spc_historique(c.id);
  return jsonb_build_object('reference',c.limites,'rules',c.regles,'chart',c.type_carte,'size',c.effectif,
    'version',c.version_moteur,'unit',r.unite,'spec',jsonb_build_object('lower',r.lsl,'upper',r.usl),
    'history',historique,'snapshot',md5(historique::text));
end $$;

create function public.spc_confirmer(p_acteur uuid, p_session uuid, p_payload jsonb, p_hash text,
  p_snapshot text, p_resultat jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.configuration_spc;
  l public.ligne_controle;
  r public.revision_caracteristique;
  date_mesure timestamptz := (p_payload->>'measuredAt')::timestamptz;
  synchronisation uuid := (p_payload->>'syncId')::uuid;
  instrument uuid := (p_payload->>'instrumentId')::uuid;
  groupe uuid; date_derniere timestamptz; etat_operation text;
  preuve jsonb; retour jsonb; signal jsonb; raison text; claims text;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_payload->>'configurationId', 8008));
  c := coreflow_private.spc_acteur((p_payload->>'configurationId')::uuid,p_acteur,p_session);
  etat_operation := coreflow_private.recevoir_operation(synchronisation,p_acteur,c.projet_id,date_mesure,p_hash,p_payload);
  if etat_operation in ('accepte','refuse') then
    return (select resultat_serveur from public.operation_sync where uuid=synchronisation);
  elsif etat_operation='conflit' then return jsonb_build_object('status','conflict','reason','fingerprint'); end if;
  select g.date_mesure into date_derniere from public.sous_groupe g
    where g.configuration_id=c.id order by g.date_mesure desc,g.id desc limit 1;
  if md5(coreflow_private.spc_historique(c.id)::text) is distinct from p_snapshot then
    raise exception 'spc_history_changed' using errcode='40001';
  end if;
  select * into l from public.ligne_controle where id=(p_payload->>'lineId')::uuid and projet_id=c.projet_id;
  select * into r from public.revision_caracteristique where id=c.revision_caracteristique_id;
  if c.statut <> 'active' or l.id is null or l.instrument_id <> instrument
    or not coreflow_private.spc_plan_applicable(l.version_id,date_mesure)
    or (c.version_plan_id is not null and l.version_id <> c.version_plan_id)
    or c.domaine_msa is null or l.revision_caracteristique_id <> r.id
    or c.version_moteur is distinct from p_resultat->>'engineVersion'
    or (r.type='variable' and p_payload->>'unit' is distinct from r.unite)
    or not isfinite(date_mesure) or date_mesure > now() or date_mesure <= date_derniere then
    raison := 'configuration_or_measurement_context';
  elsif to_regprocedure('coreflow_private.msa_qualification(uuid,uuid,uuid,text,text,timestamptz,boolean)') is null then
    raison := 'msa_unavailable';
  else
    claims := current_setting('request.jwt.claims',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',p_acteur,'role','authenticated','session_id',p_session)::text,true);
    begin
      execute 'select coreflow_private.msa_qualification($1,$2,$3,$4,$5,$6,true)'
        into preuve using instrument,c.projet_id,r.id,l.methode,c.domaine_msa,date_mesure;
    exception when insufficient_privilege then
      raison := 'msa_access_denied';
    end;
    if raison is null and (preuve->>'status' is distinct from 'accepte' or preuve->>'instrument' is distinct from instrument::text
        or preuve->>'revision' is distinct from r.id::text) then
      raison := coalesce(preuve->>'status','msa_evidence_missing');
    end if;
  end if;
  if claims is null then
    claims := current_setting('request.jwt.claims',true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',p_acteur,'role','authenticated','session_id',p_session)::text,true);
  end if;
  if raison is not null then
    retour := jsonb_build_object('status','refused','reason',raison);
    update public.operation_sync set etat='refuse',resultat_serveur=retour where uuid=synchronisation;
    perform set_config('request.jwt.claims',coalesce(claims,''),true);
    return retour;
  end if;
  retour := p_resultat || jsonb_build_object('status','confirmed','sample',p_payload->'sample');
  update public.operation_sync set etat='accepte',resultat_serveur=retour where uuid=synchronisation;
  insert into public.sous_groupe(configuration_id,projet_id,ligne_id,of_id,date_mesure,effectif_inspecte,compteurs_attributs,operation_sync_id)
    values(c.id,c.projet_id,l.id,(p_payload->>'orderId')::uuid,date_mesure,
      case when r.type='variable' then jsonb_array_length(p_payload->'sample') else (p_payload->'sample'->>'size')::integer end,
      case when r.type='attribut' then p_payload->'sample' end,synchronisation)
    returning id into groupe;
  insert into public.qualification_sous_groupe(groupe_id,instrument_id,etalonnage_id,msa_id,decision,justification,preuve_msa)
    values(groupe,instrument,(preuve->>'calibration')::uuid,(preuve->>'study')::uuid,'accepte',preuve->>'exemption',preuve);
  if r.type='variable' then
    insert into public.mesure_spc(groupe_id,utilisateur_id,valeur,date_mesure,numero)
      select groupe,p_acteur,v.valeur::numeric,date_mesure,v.numero::integer
      from jsonb_array_elements_text(p_payload->'sample') with ordinality v(valeur,numero);
  end if;
  for signal in select value from jsonb_array_elements(p_resultat->'signals') loop
    insert into public.alerte(groupe_id,projet_id,regle,date_detection_locale,etat)
      values(groupe,c.projet_id,(signal->>'series') || ':' || (signal->>'rule'),date_mesure,'ouverte');
  end loop;
  perform set_config('request.jwt.claims',coalesce(claims,''),true);
  return retour;
end $$;

revoke all on function coreflow_private.spc_acteur(uuid,uuid,uuid),
  public.spc_entree_confirmation(uuid,uuid,uuid), public.spc_confirmer(uuid,uuid,jsonb,text,text,jsonb)
  from public, anon, authenticated;
grant execute on function public.spc_entree_confirmation(uuid,uuid,uuid),
  public.spc_confirmer(uuid,uuid,jsonb,text,text,jsonb) to service_role;
