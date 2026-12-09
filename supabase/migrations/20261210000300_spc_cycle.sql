alter table public.configuration_spc
  add column version_plan_id uuid,
  add column decision_comparabilite text,
  add foreign key (version_plan_id,projet_id) references public.version_document(id,projet_id);

create function public.spc_activer(p_acteur uuid, p_session uuid, p_ligne uuid, p_reference jsonb,
  p_regles jsonb, p_reference_nom text, p_domaine text, p_decision text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  l public.ligne_controle; p public.projet; r public.revision_caracteristique;
  suivi uuid; configuration uuid;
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
  if not exists(select 1 from public.version_document where id=l.version_id and statut='publie')
    or (r.type='variable') is distinct from (p_reference->>'chart' in ('Xbar-R','Xbar-S','I-MR'))
    or (p_reference->>'size')::int is distinct from l.echantillon
    or nullif(btrim(p_reference_nom),'') is null or nullif(btrim(p_domaine),'') is null then
    raise exception 'spc_invalid_baseline_context' using errcode='23514';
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
revoke all on function public.spc_activer(uuid,uuid,uuid,jsonb,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.spc_activer(uuid,uuid,uuid,jsonb,jsonb,text,text,text) to service_role;

alter table public.alerte add column accuse_par uuid references public.utilisateur;
alter table public.alerte add column accuse_le timestamptz;

create function public.spc_reaction(p_alerte uuid,p_etape text,p_texte text default null)
returns void language plpgsql security definer set search_path='' as $$
declare a public.alerte; p public.projet; acteur uuid := auth.uid();
begin
  select * into a from public.alerte where id=p_alerte for update;
  select * into p from public.projet where id=a.projet_id;
  if p.id is null or not coreflow_private.session_document_active() then
    raise exception 'spc_access_denied' using errcode='42501';
  end if;
  perform 1 from public.membre_entreprise where entreprise_id=p.entreprise_id and utilisateur_id=acteur and statut='actif' for share;
  if not found or not coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'reaction',
    case when p_etape='valider' then 'V' else 'C' end) then
    raise exception 'spc_access_denied' using errcode='42501';
  end if;
  if p_etape='accuser' and a.etat='ouverte' then
    update public.alerte set etat='accusee',accuse_par=acteur,accuse_le=now() where id=a.id;
  elsif p_etape='reagir' and a.etat='accusee' and nullif(btrim(p_texte),'') is not null and length(p_texte)<=4000 then
    insert into public.reaction(alerte_id,auteur_id,action,date_reaction) values(a.id,acteur,btrim(p_texte),now());
    update public.alerte set etat='reaction_saisie' where id=a.id;
  elsif p_etape='valider' and a.etat='reaction_saisie' and exists (
    select 1 from public.reaction where alerte_id=a.id and auteur_id<>acteur and decision is null
  ) then
    update public.reaction set responsable_validation_id=acteur,decision='accepte' where alerte_id=a.id and decision is null;
    update public.alerte set etat='cloturee' where id=a.id;
  else raise exception 'spc_invalid_reaction_transition' using errcode='23514';
  end if;
end $$;
revoke all on function public.spc_reaction(uuid,text,text) from public,anon,authenticated;
grant execute on function public.spc_reaction(uuid,text,text) to authenticated;

create function public.spc_evenement(p_groupe uuid,p_type text,p_note text,p_numero integer default null,p_valeur numeric default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  g public.sous_groupe; p public.projet; source public.mesure_spc;
  acteur uuid := auth.uid(); correction uuid;
begin
  select * into g from public.sous_groupe where id=p_groupe;
  select * into p from public.projet where id=g.projet_id;
  if p.id is null or not coreflow_private.session_document_active() then
    raise exception 'spc_access_denied' using errcode='42501';
  end if;
  perform 1 from public.membre_entreprise where entreprise_id=p.entreprise_id and utilisateur_id=acteur and statut='actif' for share;
  if not found or not coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'spc',
    case when p_type='correction' then 'U' else 'C' end) then
    raise exception 'spc_access_denied' using errcode='42501';
  end if;
  if nullif(btrim(p_note),'') is null or length(p_note)>1000
    or p_type not in ('correction','outil','lot','reglage') then
    raise exception 'spc_invalid_annotation' using errcode='23514';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(g.configuration_id::text,8008));
  if p_type='correction' then
    if p_valeur is null or abs(p_valeur) > 1e80::numeric then
      raise exception 'spc_invalid_corrected_value' using errcode='23514';
    end if;
    select m.* into source from public.mesure_spc m
      where m.groupe_id=g.id and m.numero=p_numero
      and not exists(select 1 from public.mesure_spc suivant where suivant.correction_de=m.id);
    if source.id is null then raise exception 'spc_missing_original' using errcode='23514'; end if;
    insert into public.mesure_spc(groupe_id,utilisateur_id,valeur,date_mesure,numero,correction_de,motif)
      values(g.id,acteur,p_valeur,g.date_mesure,p_numero,source.id,btrim(p_note)) returning id into correction;
  end if;
  insert into public.audit_log(utilisateur_id,action,objet,motif,apres)
    values(acteur,'spc.evenement',g.id::text,btrim(p_note),jsonb_build_object('type',p_type,'correction',correction,
      'previous',source.id,'reading',p_numero,'value',p_valeur));
  return correction;
end $$;
revoke all on function public.spc_evenement(uuid,text,text,integer,numeric) from public,anon,authenticated;
grant execute on function public.spc_evenement(uuid,text,text,integer,numeric) to authenticated;
