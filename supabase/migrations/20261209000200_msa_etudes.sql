alter table public.etude_msa
  add column auteur_msa uuid references public.utilisateur,
  add column revision_msa integer not null default 0 check (revision_msa >= 0),
  add column analyse_msa jsonb,
  add column tolerance_msa numeric check (tolerance_msa > 0 and tolerance_msa::text not in ('NaN','Infinity')),
  add column critere_msa jsonb;

create function coreflow_private.msa_etude_autorisee(p_etude uuid, p_droit text) returns public.etude_msa
language plpgsql volatile security definer set search_path='' as $$
declare e public.etude_msa;
begin
  select m.* into e from public.etude_msa m join public.projet p on p.id=m.projet_id
  where m.id=p_etude and coreflow_private.session_document_active()
    and coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'msa',p_droit)
  for update of m;
  if not found then raise exception 'msa_access_denied' using errcode='42501'; end if;
  return e;
end $$;

create function public.msa_creer_etude(
  p_projet uuid,p_instrument uuid,p_revision uuid,p_titre text,p_methode text,p_mesure text,p_domaine text,p_tolerance numeric
) returns uuid language plpgsql security definer set search_path='' as $$
declare p public.projet; d uuid; v uuid; e uuid;
begin
  select * into p from public.projet where id=p_projet;
  if not found or not coreflow_private.session_document_active()
    or not coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'msa','C') then
    raise exception 'msa_access_denied' using errcode='42501';
  end if;
  if coalesce(length(btrim(p_titre)),0) not between 1 and 160
    or coalesce(length(btrim(p_mesure)),0) not between 1 and 120
    or coalesce(length(btrim(p_domaine)),0) not between 1 and 120 then
    raise exception 'msa_invalid_study' using errcode='22023';
  end if;
  insert into public.document(projet_id,type,libelle) values(p.id,'msa',btrim(p_titre)) returning id into d;
  insert into public.version_document(document_id,projet_id,numero) values(d,p.id,1) returning id into v;
  insert into public.etude_msa(instrument_id,site_id,projet_id,revision_caracteristique_id,version_id,methode,
    methode_mesure,domaine_validite,tolerance_msa,date_effet,decision,auteur_msa)
    values(p_instrument,p.site_id,p.id,p_revision,v,p_methode,btrim(p_mesure),btrim(p_domaine),p_tolerance,now(),'en_attente',auth.uid())
    returning id into e;
  insert into public.audit_log(utilisateur_id,action,objet,apres) values(auth.uid(),'msa.creation',e::text,jsonb_build_object('version',v));
  return e;
end $$;

create function public.msa_sauver_mesure(
  p_etude uuid,p_revision integer,p_piece text,p_operateur uuid,p_essai integer,p_valeur numeric,p_resultat text,p_reference text,p_motif text
) returns integer language plpgsql security definer set search_path='' as $$
declare e public.etude_msa; precedente public.mesure_msa; nouvelle public.mesure_msa; entreprise uuid;
begin
  e := coreflow_private.msa_etude_autorisee(p_etude,'U');
  if e.revision_msa is distinct from p_revision then raise exception 'msa_revision_conflict' using errcode='40001'; end if;
  if not exists(select 1 from public.version_document where id=e.version_id and statut='brouillon') then
    raise exception 'msa_immutable' using errcode='23514';
  end if;
  select entreprise_id into entreprise from public.projet where id=e.projet_id;
  if not exists(select 1 from public.utilisateur u join public.membre_entreprise m on m.utilisateur_id=u.id
      join public.affectation a on a.utilisateur_id=u.id and a.entreprise_id=m.entreprise_id
      where u.id=p_operateur and u.statut='actif' and m.statut='actif' and m.entreprise_id=entreprise
        and a.site_id=e.site_id and (a.projet_id is null or a.projet_id=e.projet_id)) then
    raise exception 'msa_invalid_operator' using errcode='23514';
  end if;
  if coalesce(length(btrim(p_piece)),0) not between 1 and 120 or p_essai is null or p_essai not between 1 and 50
    or p_valeur::text in ('NaN','Infinity','-Infinity') or length(p_resultat)>100 or length(p_reference)>100
    or ((e.methode='kappa') is distinct from (p_resultat is not null))
    or (p_resultat is not null and nullif(btrim(p_resultat),'') is null) then
    raise exception 'msa_invalid_measurement' using errcode='22023';
  end if;
  select * into precedente from public.mesure_msa where msa_id=e.id and piece=btrim(p_piece) and operateur_id=p_operateur and repetition=p_essai;
  if precedente.id is not null and (coalesce(length(btrim(p_motif)),0) not between 1 and 400) then
    raise exception 'msa_correction_reason_required' using errcode='22023';
  end if;
  if precedente.id is null and (select count(*) from public.mesure_msa where msa_id=e.id)>=30000 then
    raise exception 'msa_maximum_measurements' using errcode='22023';
  end if;
  insert into public.mesure_msa(msa_id,piece,operateur_id,repetition,valeur,resultat,reference)
    values(e.id,btrim(p_piece),p_operateur,p_essai,p_valeur,p_resultat,p_reference)
    on conflict(msa_id,piece,operateur_id,repetition) do update set valeur=excluded.valeur,resultat=excluded.resultat,reference=excluded.reference
    returning * into nouvelle;
  insert into public.audit_log(utilisateur_id,action,objet,avant,apres,motif)
    values(auth.uid(),case when precedente.id is null then 'msa.mesure' else 'msa.correction' end,
      e.id::text,case when precedente.id is not null then to_jsonb(precedente) end,to_jsonb(nouvelle),p_motif);
  update public.etude_msa set revision_msa=revision_msa+1,analyse_msa=null,pourcentage_rr=null,ndc=null,kappa=null,accord=null where id=e.id
    returning revision_msa into p_revision;
  return p_revision;
end $$;

create function public.msa_entree_analyse(p_etude uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare e public.etude_msa; mesures jsonb;
begin
  e := coreflow_private.msa_etude_autorisee(p_etude,'U');
  if not exists(select 1 from public.version_document where id=e.version_id and statut='brouillon') then
    raise exception 'msa_immutable' using errcode='23514';
  end if;
  if e.methode not in ('anova','moyenne_etendue','kappa') then
    raise exception 'msa_collection_order_required' using errcode='22023';
  end if;
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('part',piece,'operator',operateur_id,'trial',repetition,
    'value',valeur,'result',resultat,'reference',reference)) order by piece,operateur_id,repetition) into mesures
    from public.mesure_msa where msa_id=e.id;
  return jsonb_build_object('revision',e.revision_msa,'request',jsonb_build_object(
    'method',e.methode,'rows',coalesce(mesures,'[]'::jsonb),'tolerance',e.tolerance_msa));
end $$;

create function public.msa_enregistrer_analyse(p_etude uuid,p_revision integer,p_acteur uuid,p_analyse jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare e public.etude_msa; r jsonb;
begin
  select m.* into e from public.etude_msa m join public.projet p on p.id=m.projet_id
  where m.id=p_etude and coreflow_private.autorise_acteur(p_acteur,p.entreprise_id,p.site_id,p.id,'msa','U')
  for update of m;
  if not found then raise exception 'msa_access_denied' using errcode='42501'; end if;
  if e.revision_msa is distinct from p_revision then raise exception 'msa_revision_conflict' using errcode='40001'; end if;
  if not exists(select 1 from public.version_document where id=e.version_id and statut='brouillon') then
    raise exception 'msa_immutable' using errcode='23514';
  end if;
  r := p_analyse->'result';
  if r->>'method' is distinct from e.methode or p_analyse->>'engine' is distinct from 'q-nexus-msa/1.0.0'
    or length(p_analyse::text)>4000000 then raise exception 'msa_invalid_engine_response' using errcode='22023'; end if;
  update public.etude_msa set analyse_msa=p_analyse,
    pourcentage_rr=(r#>>'{components,gage,studyVariationPct}')::numeric,
    ndc=(r->>'ndc')::integer,kappa=(r->>'fleissKappa')::numeric,accord=100*(r#>>'{reference,agreement}')::numeric
    where id=e.id;
  insert into public.audit_log(utilisateur_id,action,objet,apres) values(p_acteur,'msa.analyse',e.id::text,
    jsonb_build_object('revision',p_revision,'engine',p_analyse->>'engine'));
end $$;

create function public.msa_workflow(p_etude uuid,p_revision integer,p_action text,
  p_decision text default null,p_restrictions text default null,p_echeance timestamptz default null,
  p_critere jsonb default null) returns void language plpgsql security definer set search_path='' as $$
declare e public.etude_msa; etat text; acteur uuid:=auth.uid();
begin
  e := coreflow_private.msa_etude_autorisee(p_etude,case when p_action='submit' then 'U' else 'V' end);
  if e.revision_msa is distinct from p_revision then raise exception 'msa_revision_conflict' using errcode='40001'; end if;
  select statut into etat from public.version_document where id=e.version_id for update;
  if p_action='submit' and etat='brouillon' and e.auteur_msa is not null and e.analyse_msa is not null then
    if p_decision is null or p_decision not in ('accepte','conditionnel','refuse')
      or (p_decision='conditionnel' and nullif(btrim(p_restrictions),'') is null)
      or (p_echeance is not null and (not isfinite(p_echeance) or p_echeance<=now()))
      or coalesce(length(btrim(p_critere->>'reference')),0) not between 1 and 240
      or coalesce(length(btrim(p_critere->>'version')),0) not between 1 and 60
      or coalesce(length(btrim(p_critere->>'rule')),0) not between 1 and 1500
      or length(p_critere::text)>12000 then raise exception 'msa_invalid_decision' using errcode='22023'; end if;
    update public.etude_msa set decision=p_decision,restrictions=nullif(btrim(p_restrictions),''),date_effet=now(),
      echeance=p_echeance,critere_msa=p_critere where id=e.id;
    update public.version_document set statut='verification',
      instantane=jsonb_build_object('revision',p_revision,'analyse',e.analyse_msa,'decision',p_decision,
        'restrictions',p_restrictions,'criteria',p_critere,'expiresAt',p_echeance)
      where id=e.version_id;
  elsif p_action='verify' and etat='verification' and acteur<>e.auteur_msa
    and not exists(select 1 from public.approbation where version_id=e.version_id) then
    insert into public.approbation(version_id,utilisateur_id,etape,decision,signature)
      values(e.version_id,acteur,'verification','accepte',jsonb_build_object('acteur',acteur,'mode','session_authentifiee'));
  elsif p_action='approve' and etat='verification' and acteur<>e.auteur_msa
    and exists(select 1 from public.approbation where version_id=e.version_id and etape='verification'
      and decision='accepte' and utilisateur_id<>acteur) then
    insert into public.approbation(version_id,utilisateur_id,etape,decision,signature)
      values(e.version_id,acteur,'approbation','accepte',jsonb_build_object('acteur',acteur,'mode','session_authentifiee'));
    update public.version_document set statut='approuve' where id=e.version_id;
  elsif p_action='publish' and etat='approuve' then
    update public.version_document set statut='publie' where id=e.version_id;
  else raise exception 'msa_invalid_transition' using errcode='23514';
  end if;
  insert into public.audit_log(utilisateur_id,action,objet,apres) values(acteur,'msa.'||p_action,e.id::text,
    jsonb_build_object('version',e.version_id,'revision',p_revision));
end $$;

revoke all on function coreflow_private.msa_etude_autorisee(uuid,text),
  public.msa_creer_etude(uuid,uuid,uuid,text,text,text,text,numeric),
  public.msa_sauver_mesure(uuid,integer,text,uuid,integer,numeric,text,text,text),
  public.msa_entree_analyse(uuid), public.msa_enregistrer_analyse(uuid,integer,uuid,jsonb),
  public.msa_workflow(uuid,integer,text,text,text,timestamptz,jsonb) from public,anon,authenticated;
grant execute on function public.msa_creer_etude(uuid,uuid,uuid,text,text,text,text,numeric),
  public.msa_sauver_mesure(uuid,integer,text,uuid,integer,numeric,text,text,text),
  public.msa_entree_analyse(uuid), public.msa_workflow(uuid,integer,text,text,text,timestamptz,jsonb) to authenticated;
grant execute on function public.msa_enregistrer_analyse(uuid,integer,uuid,jsonb) to service_role;
