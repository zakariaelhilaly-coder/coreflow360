-- Synthetic seed required. Operates in a transaction that is rolled back.
begin;
create function pg_temp.require(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'APQP: %',label; end if; end $$;
create function pg_temp.apqp_actor(u uuid) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object('sub',u,'session_id',md5('apqp09:'||u)::uuid)::text,true);
$$;
do $$
declare
  ent uuid:=md5('demo:entreprise-a')::uuid;
  site uuid:=md5('demo:site-a')::uuid;
  outsider uuid:=md5('demo:qualite-b')::uuid;
  author uuid:=md5('demo:qualite-a')::uuid;
  reviewer uuid:=md5('demo:verification-a')::uuid;
  approver uuid:=md5('demo:atelier-a')::uuid;
  blocked_gate uuid; fixture_model uuid; project uuid; f1 uuid; f2 uuid; milestone uuid; rev uuid; car uuid; rev2 uuid;
  template jsonb:='{"phases":[{"label":"Planning","weight":2,"deliverables":["CDC"],"milestones":[{"label":"M1","checks":["Spec approved"]}]},{"label":"Product"},{"label":"Process"},{"label":"Validation"},{"label":"Feedback"}]}';
begin
  insert into auth.sessions(id,user_id)
    select md5('apqp09:'||u)::uuid,u from unnest(array[author,reviewer,approver,outsider]) u;
  insert into public.affectation(utilisateur_id,entreprise_id,site_id,role_id)
    select u,ent,site,'chef' from unnest(array[author,reviewer,approver]) u;
  insert into public.affectation(utilisateur_id,entreprise_id,site_id,role_id)
    values(author,ent,site,'admin'),(reviewer,ent,site,'admin');
  perform pg_temp.apqp_actor(author);
  fixture_model:=public.apqp_modele(site,'creer',null,'RECETTE 009.3','client',template);
  begin
    perform public.apqp_modele(site,'approuver',fixture_model);
    raise exception 'self approval admitted';
  exception when check_violation then null; end;
  perform pg_temp.apqp_actor(reviewer);
  perform public.apqp_modele(site,'approuver',fixture_model);
  begin
    update public.modele set contenu='{}' where id=fixture_model;
    raise exception 'approved template changed';
  exception when check_violation then null; end;
  perform pg_temp.apqp_actor(outsider);
  begin
    perform public.apqp_creer(site,fixture_model,md5('demo:produit-a')::uuid,'project','customer',null,null,null);
    raise exception 'cross-company create admitted';
  exception when insufficient_privilege then null; end;
  perform pg_temp.apqp_actor(author);
  begin
    perform public.apqp_creer(site,fixture_model,md5('demo:produit-a')::uuid,'reverse dates','customer',author,'2026-12-20','2026-12-09');
    raise exception 'reverse dates accepted';
  exception when check_violation then if sqlerrm<>'apqp_dates_reversed' then raise; end if; end;
  begin
    perform public.apqp_creer(site,fixture_model,md5('demo:produit-a')::uuid,'unknown owner scope','customer',
      md5('demo:operateur-a')::uuid,'2026-12-09','2026-12-20');
    raise exception 'project-only owner used at site creation';
  exception when check_violation then if sqlerrm<>'apqp_owner_out_of_scope' then raise; end if; end;
  project:=public.apqp_creer(site,fixture_model,md5('demo:produit-a')::uuid,'project','customer',author,'2026-12-09','2026-12-20');
  perform pg_temp.require((select count(*)=5 and min(debut)='2026-12-09' and max(echeance)='2026-12-20'
    from public.phase where projet_id=project),'weighted dates span the project');
  perform pg_temp.require((select echeance='2026-12-11' from public.phase where projet_id=project and numero=1),'weight is applied');
  perform pg_temp.require((select count(*)=1 from public.jalon where projet_id=project and statut='brouillon'
    and checklist='[{"label":"Spec approved","done":false}]'::jsonb),'template milestone and checklist copied');
  perform pg_temp.require((select count(*)=5 from public.phase where projet_id=project),'five phases inside the creation transaction');
  perform pg_temp.require((select count(*)=1 from public.livrable where projet_id=project),'template deliverable copied');
  perform pg_temp.require(jsonb_array_length(public.apqp_catalogue(site,null)->'models')>=1,'approved scoped catalogue');
  select id into strict f1 from public.phase where projet_id=project and numero=1;
  select id into strict f2 from public.phase where projet_id=project and numero=2;
  perform public.apqp_modifier(project,'phase',f1,'{"status":"en_cours","expected":0}');
  begin
    perform public.apqp_modifier(project,'phase',f1,'{"status":"termine","expected":0}');
    raise exception 'stale phase overwrite admitted';
  exception when serialization_failure then null; end;
  perform public.apqp_modifier(project,'dependance',f1,jsonb_build_object('after',f2));
  begin
    perform public.apqp_modifier(project,'dependance',f2,jsonb_build_object('after',f1));
    raise exception 'cyclic dependency admitted';
  exception when check_violation then null; end;
  milestone:=public.apqp_modifier(project,'creer_jalon',null,jsonb_build_object('label','Gate','phase',f2,
    'checks','[{"label":"evidence","done":true}]'::jsonb));
  perform public.apqp_modifier(project,'soumettre_jalon',milestone,'{"decision":"go","reason":"checked","expected":0}');
  begin
    perform public.apqp_modifier(project,'verifier_jalon',milestone,'{"attestation":true}');
    raise exception 'author verified own milestone';
  exception when check_violation then null; end;
  perform pg_temp.apqp_actor(reviewer);
  perform public.apqp_modifier(project,'verifier_jalon',milestone,'{"attestation":true}');
  begin
    perform public.apqp_modifier(project,'approuver_jalon',milestone,'{"attestation":true}');
    raise exception 'reviewer approved own review';
  exception when check_violation then null; end;
  perform pg_temp.apqp_actor(approver);
  perform public.apqp_modifier(project,'approuver_jalon',milestone,'{"attestation":true}');
  perform pg_temp.require((select decision='go' and signature->>'signer'=approver::text from public.jalon where id=milestone),
    'authorized attestation and decision saved');
  perform pg_temp.apqp_actor(author);
  blocked_gate:=public.apqp_modifier(project,'creer_jalon',null,jsonb_build_object('label','Blocked','phase',f1,
    'checks','[{"label":"pending","done":false}]'::jsonb));
  perform public.apqp_modifier(project,'soumettre_jalon',blocked_gate,'{"decision":"go","reason":"check criteria","expected":0}');
  perform pg_temp.apqp_actor(reviewer);
  perform public.apqp_modifier(project,'verifier_jalon',blocked_gate,'{"attestation":true}');
  perform pg_temp.apqp_actor(approver);
  begin
    perform public.apqp_modifier(project,'approuver_jalon',blocked_gate,'{"attestation":true}');
    raise exception 'incomplete go approved';
  exception when check_violation then null; end;
  perform public.apqp_modifier(project,'retour_jalon',blocked_gate,'{"reason":"evidence missing"}');
  perform pg_temp.require((select statut='brouillon' from public.jalon where id=blocked_gate),'gate can be returned for corrections');
  perform pg_temp.apqp_actor(author);
  rev:=public.apqp_modifier(project,'caracteristique',null,'{"reference":"CC-01","label":"Diameter","category":"CC","kind":"variable","unit":"mm","lower":11,"upper":13}');
  select caracteristique_id into strict car from public.revision_caracteristique where id=rev;
  perform pg_temp.apqp_actor(reviewer);
  perform public.apqp_modifier(project,'publier_revision',rev,'{"attestation":true}');
  perform pg_temp.apqp_actor(author);
  rev2:=public.apqp_modifier(project,'revision',car,'{"label":"Diameter v2","category":"CC","kind":"variable","unit":"mm","lower":11.5,"upper":12.5}');
  perform pg_temp.require((select count(*)=2 from public.revision_caracteristique where caracteristique_id=car),'identity preserved across revisions');
  perform pg_temp.require((select statut='publie' and lsl=11 from public.revision_caracteristique where id=rev),'original evidence preserved');
  perform pg_temp.require((select statut='brouillon' and numero=2 from public.revision_caracteristique where id=rev2),'new revision is draft');
  perform pg_temp.require(exists(select 1 from public.audit_log where utilisateur_id=author and objet='revision_caracteristique'),'audit row signed by session actor');
  update public.membre_entreprise set statut='suspendu' where utilisateur_id=author and entreprise_id=ent;
  begin
    perform public.apqp_modifier(project,'phase',f1,'{"status":"termine","expected":1}');
    raise exception 'suspended user wrote project';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
