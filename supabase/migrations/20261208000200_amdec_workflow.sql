-- AMD-01 : brouillon versionné et transitions sous contrôle de PostgreSQL.
alter table public.version_document add column amdec_revision integer not null default 0 check (amdec_revision >= 0);
alter table public.version_document add column amdec_auteur uuid references public.utilisateur;

create function coreflow_private.amdec_contexte(p_version uuid, p_droit text)
returns public.version_document
language plpgsql security definer set search_path = '' as $$
declare v public.version_document; p public.projet;
begin
  select vd.* into v from public.version_document vd
  join public.etude_amdec e on e.document_id=vd.document_id and e.projet_id=vd.projet_id
  where vd.id=p_version for update of vd;
  select * into p from public.projet where id=v.projet_id;
  if v.id is null or not coreflow_private.session_document_active()
    or not coreflow_private.autorise(p.entreprise_id,p.site_id,p.id,'amdec',p_droit) then
    raise exception 'Version AMDEC hors périmètre' using errcode='42501';
  end if;
  if exists (select 1 from public.version_document n where n.document_id=v.document_id and n.numero>v.numero) then
    raise exception 'Version historique' using errcode='23514';
  end if;
  -- Les versions déjà normalisées doivent conserver leur historique et leur représentation d’origine.
  if v.instantane->'amdec' is null and exists (select 1 from public.structure_amdec s where s.version_id=v.id) then
    raise exception 'Version AMDEC historique normalisée' using errcode='23514';
  end if;
  return v;
end $$;

create function coreflow_private.amdec_valider_contenu(p_contenu jsonb, p_version public.version_document)
returns void language plpgsql set search_path = '' as $$
declare ligne jsonb; champ text; ratings jsonb; domaine text;
begin
  if jsonb_typeof(p_contenu) is distinct from 'object' or octet_length(p_contenu::text)>500000
    or p_contenu - array['scope','objective','team','template','structure','functions','risks','actions'] <> '{}' then
    raise exception 'Contenu AMDEC invalide' using errcode='22023';
  end if;
  if p_contenu->>'template' is not null and not exists (
    select 1 from public.modele_amdec m join public.etude_amdec e on e.entreprise_id=m.entreprise_id and e.type=m.type
    where e.document_id=p_version.document_id and m.id=(p_contenu->>'template')::uuid and m.statut='publie'
  ) then raise exception 'Modèle AMDEC hors périmètre' using errcode='23514'; end if;
  foreach champ in array array['scope','objective','team'] loop
    if jsonb_typeof(p_contenu->champ) is distinct from 'string'
       or length(p_contenu->>champ)>4000 then
      raise exception 'Texte AMDEC invalide' using errcode='22023';
    end if;
  end loop;
  foreach champ in array array['structure','functions','risks','actions'] loop
    if jsonb_typeof(p_contenu->champ) is distinct from 'array' or jsonb_array_length(p_contenu->champ)>500 then
      raise exception 'Table AMDEC invalide' using errcode='22023';
    end if;
    if exists (select 1 from jsonb_array_elements(p_contenu->champ) x
        group by (x->>'id')::uuid having count(*)>1) then
      raise exception 'Identifiant AMDEC dupliqué' using errcode='22023';
    end if;
    for ligne in select value from jsonb_array_elements(p_contenu->champ) loop
      if (ligne->>'id')::uuid is null then raise exception 'Identifiant AMDEC requis' using errcode='22023'; end if;
      foreach domaine in array case champ
        when 'structure' then array['title','category'] when 'functions' then array['title','requirement']
        when 'risks' then array['mode','effect','cause','prevention','detection']
        else array['description','owner','due','evidence','kind','state'] end
      loop
        if jsonb_typeof(ligne->domaine) is distinct from 'string' or length(ligne->>domaine)>4000 then
          raise exception 'Champ AMDEC invalide' using errcode='22023';
        end if;
      end loop;
      if champ='structure' then
        if ligne->>'operation' is not null and not exists (select 1 from public.operation o
          where o.id=(ligne->>'operation')::uuid and o.projet_id=p_version.projet_id
            and o.processus_id=(p_version.instantane->>'processus_id')::uuid) then
          raise exception 'Opération hors processus' using errcode='23514';
        end if;
      elsif champ='functions' then
        if not exists (select 1 from jsonb_array_elements(p_contenu->'structure') x where x->>'id'=ligne->>'structure')
          or (ligne->>'characteristic' is not null and not exists (
            select 1 from public.revision_caracteristique r where r.id=(ligne->>'characteristic')::uuid
              and r.projet_id=p_version.projet_id and r.statut in ('approuve','publie'))) then
          raise exception 'Structure ou caractéristique invalide' using errcode='23514';
        end if;
      elsif champ='risks' then
        if ligne ? 'articles' and (jsonb_typeof(ligne->'articles')<>'object' or exists (
          select 1 from jsonb_each_text(ligne->'articles') src
          where not exists (
            select 1 from public.entree_generique g join public.projet p on p.entreprise_id=g.entreprise_id
            where p.id=p_version.projet_id and g.id=src.value::uuid and g.statut='publie'
              and g.type=case src.key when 'mode' then 'mode' when 'effect' then 'effet'
                when 'cause' then 'cause' when 'prevention' then 'controle' when 'detection' then 'controle' end
          )
        )) then raise exception 'Article AMDEC incompatible' using errcode='23514'; end if;
        if not exists (select 1 from jsonb_array_elements(p_contenu->'functions') x where x->>'id'=ligne->>'fn')
          or (ligne->>'source' is not null and not exists (
            select 1 from public.entree_generique g join public.projet p on p.entreprise_id=g.entreprise_id
            where p.id=p_version.projet_id and g.id=(ligne->>'source')::uuid and g.type='mode' and g.statut='publie'))
          or (ligne->>'grid' is not null and not exists (
            select 1 from public.grille_cotation g join public.projet p on p.entreprise_id=g.entreprise_id
            where p.id=p_version.projet_id and g.id=(ligne->>'grid')::uuid and g.type='action-priority-v1'
              and g.contenu->>'status'='validated')) then
          raise exception 'Fonction invalide ou catalogue indisponible' using errcode='23514';
        end if;
      else
        if not exists (select 1 from jsonb_array_elements(p_contenu->'risks') x where x->>'id'=ligne->>'risk')
          or ligne->>'state' not in ('open','progress','closed') or ligne->>'kind' not in ('prevention','detection')
          or (ligne->>'state'='closed' and (coalesce(btrim(ligne->>'evidence'),'')='' or ligne->>'residual' is null))
          or (ligne->>'source' is not null and not exists (
            select 1 from public.entree_generique e join public.projet p on p.entreprise_id=e.entreprise_id
            where p.id=p_version.projet_id and e.id=(ligne->>'source')::uuid and e.type='action' and e.statut='publie'
          ))
          or not exists (select 1 from public.amdec_responsables(p_version.projet_id) u where u.id=(ligne->>'owner')::uuid)
          or (ligne->>'due')::date is null then
          raise exception 'Action ou preuve invalide' using errcode='23514';
        end if;
      end if;
      if champ='risks' or (champ='actions' and ligne->>'residual' is not null) then
        ratings := case when champ='risks' then ligne->'ratings' else ligne->'residual' end;
        foreach domaine in array array['s','o','d'] loop
          if jsonb_typeof(ratings->domaine) is distinct from 'number' or ratings->>domaine !~ '^([1-9]|10)$' then
            raise exception 'Cotation invalide' using errcode='22023';
          end if;
        end loop;
      end if;
    end loop;
  end loop;
  for ligne in select value from jsonb_array_elements(p_contenu->'structure') loop
    -- UNION déduplique les ascendants pour que la recherche termine même en présence d’une boucle.
    if ligne->>'parent' is not null and (not exists (
      select 1 from jsonb_array_elements(p_contenu->'structure') x where x->>'id'=ligne->>'parent'
    ) or exists (
      with recursive parents(n) as (
        select ligne->>'parent'
        union
        select x->>'parent' from parents p
          join lateral jsonb_array_elements(p_contenu->'structure') x on x->>'id'=p.n
      )
      select 1 from parents where n=ligne->>'id'
    )) then
      raise exception 'Arborescence cyclique ou incomplète' using errcode='23514';
    end if;
  end loop;
end $$;

create function public.amdec_enregistrer(p_version uuid, p_revision integer, p_contenu jsonb)
returns void language plpgsql security definer set search_path = '' as $$
declare v public.version_document; auteur uuid;
begin
  v := coreflow_private.amdec_contexte(p_version,'U');
  select a.utilisateur_id into auteur from public.audit_log a join public.etude_amdec e on e.id::text=a.objet
    where e.document_id=v.document_id and a.action='amdec.creation' order by a.id limit 1;
  if v.statut <> 'brouillon' then raise exception 'Version AMDEC figée' using errcode='23514'; end if;
  if v.amdec_revision is distinct from p_revision then
    raise exception 'Le brouillon a changé' using errcode='40001';
  end if;
  perform coreflow_private.amdec_valider_contenu(p_contenu,v);
  update public.version_document set
    instantane=coalesce(v.instantane,'{}') || jsonb_build_object('amdec',p_contenu),
    amdec_revision=v.amdec_revision+1, amdec_auteur=coalesce(v.amdec_auteur,auteur,auth.uid())
  where id=v.id;
end $$;

create function public.amdec_workflow(p_version uuid, p_revision integer, p_action text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v public.version_document; acteur uuid := auth.uid(); nouvelle uuid; auteur uuid; contenu jsonb;
begin
  if p_action is null or p_action not in ('submit','verify','approve','publish','revise') then
    raise exception 'Transition inconnue' using errcode='22023';
  end if;
  v := coreflow_private.amdec_contexte(p_version,case
    when p_action='submit' then 'U' when p_action='revise' then 'C' else 'V' end);
  if v.amdec_revision is distinct from p_revision then
    raise exception 'Le brouillon a changé' using errcode='40001';
  end if;
  select a.utilisateur_id into auteur from public.audit_log a join public.etude_amdec e on e.id::text=a.objet
    where e.document_id=v.document_id and a.action='amdec.creation' order by a.id limit 1;
  auteur := coalesce(v.amdec_auteur,auteur);
  contenu := v.instantane->'amdec';

  if p_action='submit' and v.statut='brouillon' and auteur is not null
    and coalesce(btrim(contenu->>'scope'),'')<>'' and jsonb_array_length(contenu->'risks')>0 then
    perform coreflow_private.amdec_valider_contenu(contenu,v);
    perform coreflow_private.amdec_projeter(v,contenu);
    update public.version_document set statut='verification', amdec_auteur=auteur where id=v.id;
  elsif p_action in ('verify','approve') and v.statut='verification' and acteur<>auteur then
    if p_action='verify' and not exists (
      select 1 from public.approbation a where a.version_id=v.id and a.etape='verification'
    ) then
      insert into public.approbation(version_id,utilisateur_id,etape,decision,signature)
        values(v.id,acteur,'verification','accepte',jsonb_build_object('mode','session_authentifiee','acteur',acteur));
    elsif p_action='approve' and exists (
      select 1 from public.approbation a where a.version_id=v.id and a.etape='verification'
        and a.utilisateur_id<>acteur and a.decision='accepte'
    ) then
      insert into public.approbation(version_id,utilisateur_id,etape,decision,signature)
        values(v.id,acteur,'approbation','accepte',jsonb_build_object('mode','session_authentifiee','acteur',acteur));
      update public.version_document set statut='approuve' where id=v.id;
    else
      raise exception 'Décision AMDEC interdite' using errcode='23514';
    end if;
  elsif p_action='publish' and v.statut='approuve' then
    update public.version_document set statut='publie' where id=v.id;
  elsif p_action='revise' and v.statut in ('approuve','publie') then
    insert into public.version_document(document_id,projet_id,numero,instantane,amdec_auteur)
      values(v.document_id,v.projet_id,v.numero+1,v.instantane,acteur) returning id into nouvelle;
  else
    raise exception 'Transition AMDEC interdite' using errcode='23514';
  end if;
  return coalesce(nouvelle,v.id);
end $$;

revoke all on function coreflow_private.amdec_contexte(uuid,text),
  coreflow_private.amdec_valider_contenu(jsonb,public.version_document) from public, anon, authenticated;
revoke all on function public.amdec_enregistrer(uuid,integer,jsonb),
  public.amdec_workflow(uuid,integer,text) from public, anon, authenticated;
grant execute on function public.amdec_enregistrer(uuid,integer,jsonb),
  public.amdec_workflow(uuid,integer,text) to authenticated;
