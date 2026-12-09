-- Mission 009.3: APQP only. Existing identifiers and inter-module references remain stable.
alter table public.modele add column statut_apqp text check (statut_apqp in ('brouillon','approuve')),
  add column auteur_apqp uuid references public.utilisateur, add column approbateur_apqp uuid references public.utilisateur;
alter table public.projet add column apqp_revision integer not null default 0, add column titre_apqp text, add column responsable_id uuid references public.utilisateur,
  add column debut_prevu date, add column echeance date,
  add constraint apqp_dates_projet check(debut_prevu<=echeance);
alter table public.phase add column apqp_revision integer not null default 0;
alter table public.livrable add column apqp_revision integer not null default 0;
alter table public.jalon add column apqp_revision integer not null default 0;
alter table public.phase add constraint apqp_dates_phase check(debut<=echeance) not valid;
alter table public.jalon add column auteur_apqp uuid references public.utilisateur,
  add column verificateur_apqp uuid references public.utilisateur, add column proposition_apqp jsonb;
alter table public.revision_caracteristique add column auteur_apqp uuid references public.utilisateur;
create table public.apqp_dependance (
  projet_id uuid not null, avant uuid not null, apres uuid not null,
  primary key (projet_id,avant,apres), check(avant<>apres),
  foreign key (avant,projet_id) references public.phase(id,projet_id),
  foreign key (apres,projet_id) references public.phase(id,projet_id)
);
alter table public.apqp_dependance enable row level security;
revoke all on public.apqp_dependance from public,anon,authenticated;
grant select on public.apqp_dependance to authenticated;
create policy apqp_dependance_lecture on public.apqp_dependance for select to authenticated
  using(coreflow_private.lit_projet(projet_id,'apqp'));
create trigger apqp_dependance_audit after insert or delete on public.apqp_dependance
  for each row execute function coreflow_private.journaliser();

create function coreflow_private.apqp_exiger(p_site uuid,p_projet uuid,p_module text,p_droit text)
returns uuid language plpgsql set search_path='' as $$
declare ent uuid;
begin
  select entreprise_id into ent from public.site where id=p_site;
  if ent is null or not coreflow_private.session_document_active() or
    not coreflow_private.autorise(ent,p_site,p_projet,p_module,p_droit) then
    raise exception 'apqp_access_denied' using errcode='42501';
  end if;
  perform 1 from public.membre_entreprise where entreprise_id=ent and utilisateur_id=auth.uid()
    and statut='actif' for share;
  if not found then raise exception 'apqp_access_denied' using errcode='42501'; end if;
  return ent;
end $$;

create function coreflow_private.apqp_responsable(p_site uuid,p_projet uuid,p_acteur uuid)
returns uuid language plpgsql stable set search_path='' as $$
begin
  if p_acteur is not null and not exists(
    select 1 from public.affectation a where a.utilisateur_id=p_acteur and a.site_id=p_site
      and (a.projet_id is null or a.projet_id=p_projet)
      and coreflow_private.membre_actif(a.entreprise_id,p_acteur)
  ) then raise exception 'apqp_owner_out_of_scope' using errcode='23514'; end if;
  return p_acteur;
end $$;

create function coreflow_private.apqp_figer_workflow() returns trigger
language plpgsql set search_path='' as $$
begin
  if tg_table_name='modele' then
    if tg_op='UPDATE' and to_jsonb(old)->>'statut_apqp'='brouillon'
      and to_jsonb(new)->>'statut_apqp'='approuve'
      and to_jsonb(new)->>'approbateur_apqp'=auth.uid()::text
      and to_jsonb(old)->>'auteur_apqp'<>auth.uid()::text
      and (to_jsonb(old)-array['statut_apqp','approbateur_apqp'])=(to_jsonb(new)-array['statut_apqp','approbateur_apqp']) then
      return new;
    end if;
    raise exception 'apqp_immutable_template' using errcode='23514';
  end if;
  if tg_table_name='jalon' and (to_jsonb(old)->>'statut'='approuve' or to_jsonb(old)->>'decision' is not null) then
    raise exception 'apqp_immutable' using errcode='23514';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end $$;
drop trigger figer_ligne on public.modele;
create trigger apqp_figer_modele before update or delete on public.modele
  for each row execute function coreflow_private.apqp_figer_workflow();
create trigger apqp_figer_jalon before update or delete on public.jalon
  for each row execute function coreflow_private.apqp_figer_workflow();

create function public.apqp_catalogue(p_site uuid,p_projet uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare ent uuid;
begin
  select entreprise_id into ent from public.site where id=p_site;
  if not coreflow_private.session_document_active() or not (
    coreflow_private.autorise(ent,p_site,p_projet,'apqp','R')
    or coreflow_private.autorise(ent,p_site,p_projet,'apqp','C')
    or coreflow_private.autorise(ent,p_site,p_projet,'modeles','G')
    or coreflow_private.autorise(ent,p_site,p_projet,'processus','U')
    or coreflow_private.autorise(ent,p_site,p_projet,'comptes','G')
  ) or (p_projet is not null and not exists(select 1 from public.projet where id=p_projet and site_id=p_site)) then
    raise exception 'apqp_access_denied' using errcode='42501';
  end if;
  return jsonb_build_object(
    'products',(select coalesce(jsonb_agg(pr order by pr.reference),'[]') from
      (select id,reference,designation from public.produit where entreprise_id=ent and
        (p_projet is null or id in(select produit_id from public.projet where id=p_projet))) pr),
    'models',(select coalesce(jsonb_agg(m order by m.client,m.version desc),'[]') from
      (select id,client,type,version,statut_apqp,contenu from public.modele where entreprise_id=ent
        and (statut_apqp='approuve' or (statut_apqp='brouillon' and coreflow_private.autorise(ent,p_site,null,'modeles','G')))) m),
    'owners',(select coalesce(jsonb_object_agg(id,nom),'{}') from (
      select distinct u.id,u.nom from public.utilisateur u join public.affectation a on a.utilisateur_id=u.id
        where a.site_id=p_site and (a.projet_id is null or a.projet_id=p_projet)
          and coreflow_private.membre_actif(ent,u.id)
    ) owners),
    'dependencies',(select coalesce(jsonb_agg(d),'[]') from public.apqp_dependance d
      join public.projet p on p.id=d.projet_id where p.site_id=p_site
      and (p_projet is null or p.id=p_projet) and coreflow_private.lit_projet(p.id,'apqp')),
    'directory',jsonb_build_object(
      'operations',(select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'label',o.libelle)),'[]')
        from public.operation o where o.projet_id=p_projet and coreflow_private.autorise(ent,p_site,p_projet,'processus','U')),
      'stations',(select coalesce(jsonb_agg(jsonb_build_object('id',w.id,'label',w.code)),'[]') from public.poste w
        where w.site_id=p_site and coreflow_private.autorise(ent,p_site,null,'comptes','G'))),
    'processes',(select coalesce(jsonb_agg(jsonb_build_object('id',id,'label',libelle)),'[]')
      from public.processus where projet_id=p_projet and coreflow_private.autorise(ent,p_site,p_projet,'processus','U')));
end $$;

create function public.apqp_modele(p_site uuid,p_action text,p_id uuid,p_client text default null,
  p_type text default null,p_contenu jsonb default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare ent uuid; nouvelle uuid; m public.modele;
begin
  ent:=coreflow_private.apqp_exiger(p_site,null,'modeles','G');
  if p_action='creer' then
    if coalesce(length(btrim(p_client)),0) not between 1 and 160 or p_type is null or p_type not in ('AIAG','AS9145','client')
      or length(p_contenu::text)>65536 or jsonb_typeof(p_contenu->'phases') is distinct from 'array' then
      raise exception 'apqp_model_invalid' using errcode='22023';
    end if;
    if jsonb_array_length(p_contenu->'phases')<>5 or exists (
      select 1 from jsonb_array_elements(p_contenu->'phases') f where
        coalesce(length(btrim(f->>'label')),0) not between 1 and 160 or
        jsonb_typeof(coalesce(f->'deliverables','[]'))<>'array' or jsonb_typeof(coalesce(f->'milestones','[]'))<>'array'
        or (f ? 'weight' and coalesce(f->>'weight','') !~ '^[1-9][0-9]?$')
    ) then raise exception 'apqp_requires_five_phases' using errcode='23514'; end if;
    if exists(select 1 from jsonb_array_elements(p_contenu->'phases') f,
      jsonb_array_elements(coalesce(f->'deliverables','[]')) x
      where jsonb_typeof(x)<>'string' or length(btrim(x#>>'{}')) not between 1 and 160)
      then raise exception 'apqp_invalid_deliverable' using errcode='23514'; end if;
    if exists(select 1 from jsonb_array_elements(p_contenu->'phases') f,
      jsonb_array_elements(coalesce(f->'milestones','[]')) j
      where coalesce(length(btrim(j->>'label')),0) not between 1 and 160
        or jsonb_typeof(j->'checks') is distinct from 'array')
      then raise exception 'apqp_invalid_gate' using errcode='23514'; end if;
    if exists(select 1 from jsonb_array_elements(p_contenu->'phases') f,
      jsonb_array_elements(coalesce(f->'milestones','[]')) j
      where jsonb_array_length(j->'checks') not between 1 and 30
        or exists(select 1 from jsonb_array_elements(j->'checks') x
          where jsonb_typeof(x)<>'string' or length(btrim(x#>>'{}')) not between 1 and 200))
      then raise exception 'apqp_invalid_checklist' using errcode='23514'; end if;
    perform pg_advisory_xact_lock(hashtextextended(ent::text||btrim(p_client)||p_type,930));
    insert into public.modele(entreprise_id,client,type,version,contenu,statut_apqp,auteur_apqp)
      select ent,btrim(p_client),p_type,coalesce(max(version),0)+1,p_contenu,'brouillon',auth.uid()
      from public.modele where entreprise_id=ent and client=btrim(p_client) and type=p_type returning id into nouvelle;
    return nouvelle;
  elsif p_action='approuver' then
    select * into m from public.modele where id=p_id and entreprise_id=ent for update;
    if not found or m.statut_apqp is distinct from 'brouillon' or m.auteur_apqp=auth.uid() then
      raise exception 'apqp_model_review_denied' using errcode='23514';
    end if;
    update public.modele set statut_apqp='approuve',approbateur_apqp=auth.uid() where id=m.id;
    return m.id;
  end if;
  raise exception 'apqp_action' using errcode='22023';
end $$;

create function public.apqp_creer(p_site uuid,p_modele uuid,p_produit uuid,p_titre text,p_client text,
  p_responsable uuid,p_debut date,p_fin date)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  ent uuid; m public.modele; nouveau uuid; f jsonb; ordre int:=0; phase_id uuid;
  poids_total int; poids_cumule int:=0; jours int; offset_avant int;
  debut_phase date; fin_phase date;
begin
  ent:=coreflow_private.apqp_exiger(p_site,null,'apqp','C');
  select * into m from public.modele where id=p_modele and entreprise_id=ent and statut_apqp='approuve';
  if not found then raise exception 'apqp_template_not_approved' using errcode='23514'; end if;
  if not exists(select 1 from public.produit where id=p_produit and entreprise_id=ent) then
    raise exception 'apqp_product_out_of_scope' using errcode='23514'; end if;
  if p_debut is not null and p_fin is not null then
    if p_fin < p_debut then raise exception 'apqp_dates_reversed' using errcode='23514'; end if;
    jours:=p_fin-p_debut+1;
    if jours<5 then raise exception 'apqp_dates_too_short' using errcode='23514'; end if;
    select sum(coalesce((x->>'weight')::int,1)) into poids_total from jsonb_array_elements(m.contenu->'phases') x;
  end if;
  if coalesce(length(btrim(p_titre)),0) not between 1 and 160
    or coalesce(length(btrim(p_client)),0) not between 1 and 160
    then
    raise exception 'apqp_project_context' using errcode='23514';
  end if;
  insert into public.projet(entreprise_id,site_id,produit_id,client,statut,modele_id,titre_apqp,responsable_id,debut_prevu,echeance)
    values(ent,p_site,p_produit,btrim(p_client),'brouillon',m.id,btrim(p_titre),
      coreflow_private.apqp_responsable(p_site,null,p_responsable),p_debut,p_fin) returning id into nouveau;
  for f in select value from jsonb_array_elements(m.contenu->'phases') loop
    ordre:=ordre+1;
    if jours is not null then
      offset_avant:=ordre-1+floor((jours-5)::numeric*poids_cumule/poids_total)::int;
      poids_cumule:=poids_cumule+coalesce((f->>'weight')::int,1);
      debut_phase:=p_debut+offset_avant;
      fin_phase:=p_debut+(ordre+floor((jours-5)::numeric*poids_cumule/poids_total)::int)-1;
    end if;
    insert into public.phase(projet_id,numero,libelle,statut,debut,echeance)
      values(nouveau,ordre,f->>'label','planifie',debut_phase,fin_phase) returning id into phase_id;
    insert into public.livrable(projet_id,phase_id,libelle,statut,echeance)
      select nouveau,phase_id,x,'planifie',fin_phase from jsonb_array_elements_text(coalesce(f->'deliverables','[]')) x;
    insert into public.jalon(projet_id,phase_id,libelle,statut,echeance,checklist,auteur_apqp)
      select nouveau,phase_id,j->>'label','brouillon',fin_phase,
        (select jsonb_agg(jsonb_build_object('label',c,'done',false)) from jsonb_array_elements_text(j->'checks') c),auth.uid()
      from jsonb_array_elements(coalesce(f->'milestones','[]')) j;
  end loop;
  if ordre<>5 then raise exception 'apqp_requires_five_phases' using errcode='23514'; end if;
  return nouveau;
end $$;

create function coreflow_private.apqp_gate(p_jalon uuid) returns jsonb
language sql stable set search_path='' as $$
  select jsonb_build_object('checks',jsonb_array_length(j.checklist),
    'missingChecks',(select count(*) from jsonb_array_elements(j.checklist) x where x->'done' is distinct from 'true'::jsonb),
    'openDeliverables',(select count(*) from public.livrable l where l.projet_id=j.projet_id and l.phase_id=j.phase_id
      and l.statut not in ('termine','approuve','publie')))
  from public.jalon j where j.id=p_jalon and jsonb_typeof(j.checklist)='array';
$$;

create function public.apqp_modifier(p_projet uuid,p_action text,p_id uuid,p_data jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  p public.projet; f public.phase; j public.jalon; c public.caracteristique;
  r public.revision_caracteristique; nouvelle uuid; ent uuid;
  label text:=btrim(p_data->>'label'); choix text:=p_data->>'decision';
  motif text:=btrim(p_data->>'reason'); etat text:=p_data->>'status';
  responsable uuid; phase_id uuid; cible uuid; gate jsonb;
begin
  if p_data is null or jsonb_typeof(p_data)<>'object' or length(p_data::text)>65536 then
    raise exception 'apqp_invalid_data' using errcode='22023';
  end if;
  select * into p from public.projet where id=p_projet for update;
  ent:=coreflow_private.apqp_exiger(p.site_id,p.id,'apqp',
    case when p_action in ('verifier_jalon','approuver_jalon','retour_jalon','publier_revision') then 'V' else 'U' end);
  if p_data ? 'owner' then
    responsable:=coreflow_private.apqp_responsable(p.site_id,p.id,(p_data->>'owner')::uuid);
  end if;
  case p_action
  when 'projet' then
    if (p_data->>'expected')::integer is distinct from p.apqp_revision then
      raise exception 'apqp_stale_project' using errcode='40001'; end if;
    if coalesce(length(label),0) not between 1 and 160 or coalesce(length(btrim(p_data->>'client')),0) not between 1 and 160
      or etat is null or etat not in ('brouillon','actif','termine','suspendu') then
      raise exception 'apqp_invalid_project' using errcode='22023'; end if;
    update public.projet set apqp_revision=apqp_revision+1,titre_apqp=label,client=btrim(p_data->>'client'),statut=etat,
      responsable_id=responsable,debut_prevu=(p_data->>'start')::date,echeance=(p_data->>'due')::date where id=p.id;
    return p.id;
  when 'phase' then
    if etat is null or etat not in ('planifie','en_cours','termine') then raise exception 'apqp_status' using errcode='22023'; end if;
    if not exists(select 1 from public.phase where id=p_id and projet_id=p.id
      and apqp_revision=(p_data->>'expected')::integer) then raise exception 'apqp_stale_phase' using errcode='40001'; end if;
    update public.phase set apqp_revision=apqp_revision+1,responsable_id=responsable,debut=(p_data->>'start')::date,
      echeance=(p_data->>'due')::date,statut=etat where id=p_id and projet_id=p.id returning id into nouvelle;
  when 'livrable' then
    if coalesce(length(label),0) not between 1 and 160 or etat is null or etat not in ('planifie','en_cours','termine') then
      raise exception 'apqp_invalid_deliverable' using errcode='22023';
    end if;
    if p_id is null then
      insert into public.livrable(projet_id,phase_id,libelle,responsable_id,echeance,statut)
        values(p.id,(p_data->>'phase')::uuid,label,responsable,(p_data->>'due')::date,etat) returning id into nouvelle;
    else
      if not exists(select 1 from public.livrable where id=p_id and projet_id=p.id
        and apqp_revision=(p_data->>'expected')::integer) then raise exception 'apqp_stale_deliverable' using errcode='40001'; end if;
      update public.livrable set apqp_revision=apqp_revision+1,libelle=label,responsable_id=responsable,echeance=(p_data->>'due')::date,statut=etat
        where id=p_id and projet_id=p.id returning id into nouvelle;
    end if;
  when 'dependance', 'retirer_dependance' then
    cible:=(p_data->>'after')::uuid;
    if p_action='retirer_dependance' then
      delete from public.apqp_dependance where projet_id=p.id and avant=p_id and apres=cible;
    else
      if exists (
        with recursive dest(id) as (
          select cible union select d.apres from public.apqp_dependance d join dest on dest.id=d.avant where d.projet_id=p.id
        ) select 1 from dest where id=p_id
      ) then raise exception 'apqp_dependency_cycle' using errcode='23514'; end if;
      insert into public.apqp_dependance values(p.id,p_id,cible) on conflict do nothing;
    end if;
    nouvelle:=cible;
  when 'creer_jalon', 'editer_jalon' then
    if coalesce(length(label),0) not between 1 and 160 or jsonb_typeof(p_data->'checks') is distinct from 'array' then
      raise exception 'apqp_invalid_gate' using errcode='22023';
    end if;
    if jsonb_array_length(p_data->'checks') not between 1 and 30 or exists (
      select 1 from jsonb_array_elements(p_data->'checks') x where
        coalesce(length(btrim(x->>'label')),0) not between 1 and 200 or jsonb_typeof(x->'done') is distinct from 'boolean'
    ) then raise exception 'apqp_invalid_checklist' using errcode='22023'; end if;
    if p_action='creer_jalon' then
      insert into public.jalon(projet_id,phase_id,libelle,responsable_id,echeance,statut,checklist,auteur_apqp)
        values(p.id,(p_data->>'phase')::uuid,label,responsable,(p_data->>'due')::date,'brouillon',p_data->'checks',auth.uid()) returning id into nouvelle;
    else
      if not exists(select 1 from public.jalon where id=p_id and projet_id=p.id
        and apqp_revision=(p_data->>'expected')::integer) then raise exception 'apqp_stale_milestone' using errcode='40001'; end if;
      update public.jalon set apqp_revision=apqp_revision+1,libelle=label,responsable_id=responsable,echeance=(p_data->>'due')::date,checklist=p_data->'checks'
        where id=p_id and projet_id=p.id and statut='brouillon' and auteur_apqp=auth.uid() returning id into nouvelle;
    end if;
  when 'soumettre_jalon','verifier_jalon','approuver_jalon','retour_jalon' then
    select * into j from public.jalon where id=p_id and projet_id=p.id for update;
    if not found or j.auteur_apqp is null then raise exception 'apqp_gate_context' using errcode='23514'; end if;
    if p_action='retour_jalon' and j.statut in ('soumis','verifie') and auth.uid()<>j.auteur_apqp
      and coalesce(length(motif),0) between 1 and 2000 then
      update public.jalon set statut='brouillon',apqp_revision=apqp_revision+1,
        verificateur_apqp=null,proposition_apqp=null where id=j.id;
      insert into public.audit_log(utilisateur_id,action,objet,motif) values(auth.uid(),'apqp.jalon_retour',j.id::text,motif);
    elsif p_action='soumettre_jalon' and j.statut='brouillon' and auth.uid()=j.auteur_apqp then
      if (p_data->>'expected')::integer is distinct from j.apqp_revision then raise exception 'apqp_stale_milestone' using errcode='40001'; end if;
      if choix is null or choix not in ('go','reserve','stop') or coalesce(length(motif),0) not between 1 and 2000 then
        raise exception 'apqp_decision_required' using errcode='23514'; end if;
      update public.jalon set statut='soumis',apqp_revision=apqp_revision+1,proposition_apqp=jsonb_build_object('decision',choix,'reason',motif)
        where id=j.id;
    elsif p_action='verifier_jalon' and j.statut='soumis' and auth.uid()<>j.auteur_apqp and p_data->>'attestation'='true' then
      update public.jalon set statut='verifie',verificateur_apqp=auth.uid() where id=j.id;
    elsif p_action='approuver_jalon' and j.statut='verifie' and auth.uid() not in(j.auteur_apqp,j.verificateur_apqp)
      and p_data->>'attestation'='true' then
      choix:=j.proposition_apqp->>'decision';
      gate:=coreflow_private.apqp_gate(j.id);
      if choix='go' and ((gate->>'checks')::int=0 or (gate->>'missingChecks')::int>0 or (gate->>'openDeliverables')::int>0) then
        raise exception 'apqp_readiness_failed' using errcode='23514'; end if;
      update public.jalon set statut='approuve',decision=choix,
        signature=jsonb_build_object('signer',auth.uid(),'date',now(),'decision',choix,'verifiedBy',j.verificateur_apqp,
          'checklist',j.checklist,'readiness',gate,'reason',j.proposition_apqp->>'reason') where id=j.id;
    else raise exception 'apqp_transition_denied' using errcode='23514'; end if;
    nouvelle:=j.id;
  when 'caracteristique','revision' then
    if coalesce(length(label),0) not between 1 and 160 or p_data->>'category' is null or p_data->>'category' not in ('CC','SC','KC')
      or p_data->>'kind' is null or p_data->>'kind' not in ('variable','attribut')
      or (p_data->>'kind'='attribut' and nullif(btrim(p_data->>'criterion'),'') is null)
      or (p_data->>'kind'='variable' and nullif(btrim(p_data->>'unit'),'') is null)
      or exists(select 1 from unnest(array[p_data->>'nominal',p_data->>'lower',p_data->>'upper']) n
        where n is not null and n !~ '^-?([0-9]+([.][0-9]*)?|[.][0-9]+)([eE][+-]?[0-9]{1,2})?$') then
      raise exception 'apqp_invalid_characteristic' using errcode='22023';
    end if;
    if p_action='caracteristique' then
      if coalesce(length(btrim(p_data->>'reference')),0) not between 1 and 80 then raise exception 'apqp_reference_required' using errcode='22023'; end if;
      insert into public.caracteristique(projet_id,reference) values(p.id,btrim(p_data->>'reference')) returning * into c;
    else
      select * into c from public.caracteristique where id=p_id and projet_id=p.id for update;
      if not found then raise exception 'apqp_characteristic_context' using errcode='23514'; end if;
      if exists(select 1 from public.revision_caracteristique where caracteristique_id=c.id and statut='brouillon') then
        raise exception 'apqp_revision_already_draft' using errcode='23514'; end if;
    end if;
    insert into public.revision_caracteristique(caracteristique_id,projet_id,numero,designation,categorie,symbole_client,
      nominal,lsl,usl,unite,type,critere_attribut,statut,auteur_apqp)
      select c.id,p.id,coalesce(max(numero),0)+1,label,p_data->>'category',p_data->>'symbol',
        (p_data->>'nominal')::numeric,(p_data->>'lower')::numeric,(p_data->>'upper')::numeric,
        p_data->>'unit',p_data->>'kind',p_data->>'criterion','brouillon',auth.uid()
      from public.revision_caracteristique where caracteristique_id=c.id returning id into nouvelle;
  when 'publier_revision' then
    select * into r from public.revision_caracteristique where id=p_id and projet_id=p.id for update;
    if not found or r.auteur_apqp is null or r.auteur_apqp=auth.uid() or r.statut<>'brouillon' or p_data->>'attestation' is distinct from 'true' then
      raise exception 'apqp_revision_review_denied' using errcode='23514'; end if;
    update public.revision_caracteristique set statut='publie' where id=r.id returning id into nouvelle;
  else raise exception 'apqp_action' using errcode='22023';
  end case;
  if nouvelle is null then raise exception 'apqp_context_mismatch' using errcode='23514'; end if;
  return nouvelle;
end $$;

create function public.apqp_referentiel(p_site uuid,p_projet uuid,p_type text,p_id uuid,p_data jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare ent uuid; label text:=btrim(p_data->>'label'); code text:=btrim(p_data->>'code'); nouveau uuid;
begin
  if coalesce(length(label),0) not between 1 and 160 then raise exception 'apqp_label_required' using errcode='22023'; end if;
  if p_type='operation' then
    ent:=coreflow_private.apqp_exiger(p_site,p_projet,'processus','U');
    if not exists(select 1 from public.projet where id=p_projet and site_id=p_site) then
      raise exception 'apqp_access_denied' using errcode='42501'; end if;
    if p_id is null then
      insert into public.operation(processus_id,projet_id,ordre,libelle,type_symbole)
        values((p_data->>'process')::uuid,p_projet,(p_data->>'order')::int,label,p_data->>'symbol') returning id into nouveau;
    else
      update public.operation set libelle=label where id=p_id and projet_id=p_projet returning id into nouveau;
    end if;
  else
    ent:=coreflow_private.apqp_exiger(p_site,null,'comptes','G');
    if p_type in ('site','produit','poste') and p_id is null and coalesce(length(code),0) not between 1 and 80 then
      raise exception 'apqp_code_required' using errcode='22023'; end if;
    case p_type
    when 'entreprise' then
      update public.entreprise set nom=label where id=ent and p_id=ent returning id into nouveau;
    when 'site' then
      if p_id is null then
        insert into public.site(entreprise_id,code,nom) values(ent,code,label) returning id into nouveau;
      else
        update public.site set nom=label where id=p_id and id=p_site returning id into nouveau;
      end if;
    when 'produit' then
      if p_id is null then
        insert into public.produit(entreprise_id,reference,designation) values(ent,code,label) returning id into nouveau;
      else
        update public.produit set designation=label where id=p_id and entreprise_id=ent returning id into nouveau;
      end if;
    when 'poste' then
      if p_id is null then
        insert into public.poste(site_id,code,qr,statut) values(p_site,code,'QNEXUS-'||gen_random_uuid()::text,'actif') returning id into nouveau;
      elsif p_data->>'status' in ('actif','inactif') then
        update public.poste set statut=p_data->>'status' where id=p_id and site_id=p_site returning id into nouveau;
      end if;
    else raise exception 'apqp_reference_kind' using errcode='22023';
    end case;
  end if;
  if nouveau is null then raise exception 'apqp_context_mismatch' using errcode='23514'; end if;
  return nouveau;
end $$;

-- Invoker queries retain the source module's RLS, including document sharing.
create function public.apqp_impacts(p_caracteristique uuid)
returns table(module text, revision integer, liens bigint)
language sql stable security invoker set search_path='' as $$
  with versions as (
    select r.id,r.numero from public.revision_caracteristique r
    where r.caracteristique_id=p_caracteristique
      and coreflow_private.session_document_active() and coreflow_private.lit_projet(r.projet_id,'apqp')
  ), dependances as (
    select 'AMDEC'::text as module,v.numero from versions v join public.risque_caracteristique x on x.revision_caracteristique_id=v.id
    union all select 'Plan',v.numero from versions v join public.ligne_controle x on x.revision_caracteristique_id=v.id
    union all select 'MSA',v.numero from versions v join public.etude_msa x on x.revision_caracteristique_id=v.id
    union all select 'SPC',v.numero from versions v join public.configuration_spc x on x.revision_caracteristique_id=v.id
  )
  select d.module,d.numero,count(*) from dependances d group by 1,2 order by 1,2;
$$;

revoke all on function coreflow_private.apqp_exiger(uuid,uuid,text,text),
  coreflow_private.apqp_responsable(uuid,uuid,uuid),coreflow_private.apqp_figer_workflow(),
  coreflow_private.apqp_gate(uuid) from public,anon,authenticated,service_role;
revoke all on function public.apqp_catalogue(uuid,uuid),public.apqp_modele(uuid,text,uuid,text,text,jsonb),
  public.apqp_creer(uuid,uuid,uuid,text,text,uuid,date,date),public.apqp_modifier(uuid,text,uuid,jsonb),
  public.apqp_referentiel(uuid,uuid,text,uuid,jsonb),public.apqp_impacts(uuid) from public,anon,authenticated;
grant execute on function public.apqp_catalogue(uuid,uuid),public.apqp_modele(uuid,text,uuid,text,text,jsonb),
  public.apqp_creer(uuid,uuid,uuid,text,text,uuid,date,date),public.apqp_modifier(uuid,text,uuid,jsonb),
  public.apqp_referentiel(uuid,uuid,text,uuid,jsonb),public.apqp_impacts(uuid) to authenticated;
