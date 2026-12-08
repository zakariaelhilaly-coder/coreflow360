-- AMD-01, AMD-03 et AMD-04 : à la soumission, publier la projection relationnelle de la version.
alter table public.action_amdec
  add column description text,
  add column type text check (type in ('prevention','detection')),
  add column responsable_libelle text;

create function coreflow_private.amdec_id(p_version uuid,p_cle text) returns uuid
language sql immutable strict set search_path='' as $$
  select md5(p_version::text || ':' || p_cle)::uuid;
$$;

create function coreflow_private.amdec_projeter(v public.version_document, c jsonb)
returns void language plpgsql set search_path='' as $$
declare entreprise uuid; ligne jsonb; cote jsonb; risque_id uuid; grille uuid; ap text; priorite_residuelle text;
begin
  select p.entreprise_id into strict entreprise from public.projet p where p.id=v.projet_id;
  insert into public.structure_amdec(id,version_id,projet_id,parent_id,operation_id,element_4m,libelle)
    select coreflow_private.amdec_id(v.id,x->>'id'),v.id,v.projet_id,
      coreflow_private.amdec_id(v.id,x->>'parent'),(x->>'operation')::uuid,nullif(x->>'category',''),x->>'title'
    from jsonb_array_elements(c->'structure') x;

  insert into public.fonction(id,version_id,projet_id,structure_id,libelle,exigence)
    select coreflow_private.amdec_id(v.id,x->>'id'),v.id,v.projet_id,
      coreflow_private.amdec_id(v.id,x->>'structure'),x->>'title',x->>'requirement'
    from jsonb_array_elements(c->'functions') x;

  for ligne in select value from jsonb_array_elements(c->'risks') loop
    risque_id := coreflow_private.amdec_id(v.id,ligne->>'id');
    grille := (ligne->>'grid')::uuid;
    cote := ligne->'ratings';
    select x->>'ap' into ap from public.grille_cotation g
      cross join lateral jsonb_array_elements(g.contenu->'data'->'entries') x
      where g.id=grille and g.entreprise_id=entreprise and g.type='action-priority-v1'
        and g.contenu->>'status'='validated' and x->>'s'=cote->>'s' and x->>'o'=cote->>'o' and x->>'d'=cote->>'d';
    if ap is null then
      raise exception 'Chaque risque exige une grille AP validée avant soumission' using errcode='23514';
    end if;

    insert into public.mode_defaillance(id,version_id,projet_id,entreprise_id,fonction_id,description,entree_source_id)
      values(coreflow_private.amdec_id(v.id,'mode:' || (ligne->>'id')),v.id,v.projet_id,entreprise,
        coreflow_private.amdec_id(v.id,ligne->>'fn'),ligne->>'mode',coalesce((ligne->'articles'->>'mode')::uuid,(ligne->>'source')::uuid));
    insert into public.effet(id,version_id,projet_id,entreprise_id,fonction_id,description,entree_source_id)
      values(coreflow_private.amdec_id(v.id,'effet:' || (ligne->>'id')),v.id,v.projet_id,entreprise,
        coreflow_private.amdec_id(v.id,ligne->>'fn'),ligne->>'effect',(ligne->'articles'->>'effect')::uuid);
    insert into public.cause(id,version_id,projet_id,entreprise_id,fonction_id,description,entree_source_id)
      values(coreflow_private.amdec_id(v.id,'cause:' || (ligne->>'id')),v.id,v.projet_id,entreprise,
        coreflow_private.amdec_id(v.id,ligne->>'fn'),ligne->>'cause',(ligne->'articles'->>'cause')::uuid);
    insert into public.risque(id,version_id,projet_id,entreprise_id,mode_id,effet_id,cause_id,s,o,d,ap,grille_version_id)
      values(risque_id,v.id,v.projet_id,entreprise,coreflow_private.amdec_id(v.id,'mode:' || (ligne->>'id')),
        coreflow_private.amdec_id(v.id,'effet:' || (ligne->>'id')),coreflow_private.amdec_id(v.id,'cause:' || (ligne->>'id')),
        (cote->>'s')::smallint,(cote->>'o')::smallint,(cote->>'d')::smallint,ap,grille);
    insert into public.risque_caracteristique(risque_id,revision_caracteristique_id,projet_id)
      select risque_id,(x->>'characteristic')::uuid,v.projet_id from jsonb_array_elements(c->'functions') x
        where x->>'id'=ligne->>'fn' and x->>'characteristic' is not null;
    insert into public.controle_amdec(risque_id,projet_id,entreprise_id,type,description,entree_source_id)
      select risque_id,v.projet_id,entreprise,ctrl,ligne->>ctrl,(ligne->'articles'->>ctrl)::uuid
      from unnest(array['prevention','detection']) ctrl where btrim(ligne->>ctrl)<>'';
  end loop;

  for ligne in select value from jsonb_array_elements(c->'actions') loop
    risque_id := coreflow_private.amdec_id(v.id,ligne->>'risk');
    cote := nullif(ligne->'residual','null'::jsonb);
    priorite_residuelle := null;
    if cote is not null then
      select x->>'ap' into priorite_residuelle from public.risque r
        join public.grille_cotation g on g.id=r.grille_version_id
        cross join lateral jsonb_array_elements(g.contenu->'data'->'entries') x
      where r.id=risque_id and x->>'s'=cote->>'s' and x->>'o'=cote->>'o' and x->>'d'=cote->>'d';
    end if;
    insert into public.action_amdec(id,risque_id,projet_id,entreprise_id,responsable_id,echeance,preuve,etat,recotation,description,type,responsable_libelle,entree_source_id)
      values(coreflow_private.amdec_id(v.id,ligne->>'id'),risque_id,v.projet_id,entreprise,(ligne->>'owner')::uuid,(ligne->>'due')::date,
        nullif(ligne->>'evidence',''),ligne->>'state',cote || jsonb_build_object('ap',priorite_residuelle),
        ligne->>'description',ligne->>'kind',(select u.nom from public.amdec_responsables(v.projet_id) u where u.id=(ligne->>'owner')::uuid),(ligne->>'source')::uuid);
  end loop;
end $$;

revoke all on function coreflow_private.amdec_id(uuid,text),
  coreflow_private.amdec_projeter(public.version_document,jsonb) from public,anon,authenticated;
