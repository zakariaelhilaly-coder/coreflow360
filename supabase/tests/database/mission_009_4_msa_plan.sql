-- Apply the actual M05.7 candidate in an isolated database before this suite.
begin;
create function pg_temp.require(ok boolean,label text) returns void language plpgsql as $$
begin if ok is distinct from true then raise exception 'MSA/Plan: %',label; end if; end $$;
do $$
declare
  p uuid:=md5('demo:projet-a')::uuid;
  r uuid:=md5('demo:revision')::uuid;
  i uuid:=md5('demo:instrument')::uuid;
  q uuid:=md5('demo:qualite-a')::uuid;
  op uuid:=md5('demo:operateur-a')::uuid;
  qs uuid:=gen_random_uuid(); os uuid:=gen_random_uuid();
  site uuid:=md5('demo:site-a')::uuid;
  source uuid:=md5('demo:controle')::uuid;
  msadoc uuid:=gen_random_uuid(); msaver uuid:=gen_random_uuid(); etude uuid:=gen_random_uuid();
  d uuid:=gen_random_uuid(); v uuid:=gen_random_uuid(); l uuid:=gen_random_uuid();
  preuve jsonb; instant timestamptz:=now(); valide uuid; nouveau_cal uuid:=gen_random_uuid(); origine_cal uuid; publication_initiale uuid;
  reference jsonb:='{"chart":"Xbar-R","size":3,"version":"1.0.0"}';
begin
  perform pg_temp.require(not has_function_privilege('authenticated','coreflow_private.msa_qualification_plan(uuid,uuid,uuid,text,text,timestamptz)','EXECUTE'),'private Plan contract');
  perform pg_temp.require(not has_function_privilege('service_role','coreflow_private.plan_domaine_msa_applicable(uuid,timestamptz)','EXECUTE'),'private domain accessor');
  insert into auth.sessions(id,user_id) values(qs,q),(os,op);
  update public.instrument set statut_operationnel='disponible' where id=i;
  insert into public.document(id,projet_id,type,libelle) values(msadoc,p,'msa','Fixture 009.4');
  insert into public.version_document(id,document_id,projet_id,numero) values(msaver,msadoc,p,1);
  insert into public.etude_msa(id,instrument_id,site_id,projet_id,revision_caracteristique_id,version_id,methode,
    decision,date_effet,echeance,methode_mesure,domaine_validite)
    values(etude,i,site,p,r,msaver,'anova','accepte',instant-interval '1 day',instant+interval '1 day','Micromètre','Axe production');
  update public.version_document set statut='verification' where id=msaver;
  insert into public.approbation(version_id,utilisateur_id,etape,decision,signature) values
    (msaver,md5('demo:verification-a')::uuid,'verification','accepte','{"fixture":true}'),
    (msaver,q,'approbation','accepte','{"fixture":true}');
  update public.version_document set statut='approuve' where id=msaver;

  perform set_config('request.jwt.claims',jsonb_build_object('sub',q,'session_id',qs)::text,true);
  preuve:=public.plan_surveillance_qualifier(p,i,r,'Micromètre','Axe production',instant);
  perform pg_temp.require(preuve->>'state'='qualified' and preuve->>'msaId'=etude::text,'actual M05.7 RPC resolved authentic proof');
  perform pg_temp.require(public.plan_surveillance_qualifier(p,i,r,'Micromètre','Other',instant)->>'state'='missing','other domain rejected');
  perform pg_temp.require(public.plan_surveillance_qualifier(p,i,r,'Micromètre','Axe production',instant+interval '2 day')->>'state'='expired','measurement date controls expiry');
  perform pg_temp.require(public.plan_surveillance_qualifier(p,i,r,'Micromètre','Axe production',instant-interval '2 day')->>'state'='missing','study before effective date refused');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',op,'session_id',os)::text,true);
  perform pg_temp.require(coreflow_private.msa_qualification_plan(i,p,r,'Micromètre','Axe production',instant)->>'status'='accepte','Plan read context with no MSA read');
  begin
    perform public.msa_qualification(i,p,r,'Micromètre','Axe production',instant);
    raise exception 'Plan reader gained MSA read';
  exception when insufficient_privilege then null; end;
  begin
    perform public.plan_surveillance_qualifier(p,i,r,'Micromètre','Axe production',instant);
    raise exception 'Plan reader gained U/V';
  exception when insufficient_privilege then null; end;
  begin
    perform coreflow_private.msa_qualification_plan(i,md5('demo:projet-b')::uuid,r,'Micromètre','Axe production',instant);
    raise exception 'other tenant admitted';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claims','{}',true);

  insert into public.document(id,projet_id,type,libelle) values(d,p,'plan','Fixture Plan 009.4');
  insert into public.version_document(id,document_id,projet_id,numero) values(v,d,p,1);
  insert into public.plan_surveillance(projet_id,document_id,type) values(p,d,'production');
  insert into public.ligne_controle(id,version_id,projet_id,site_id,revision_caracteristique_id,
    operation_id,poste_id,instrument_id,frequence,echantillon,methode,reaction)
    select l,v,p,lc.site_id,r,lc.operation_id,lc.poste_id,i,lc.frequence,lc.echantillon,lc.methode,lc.reaction
    from public.ligne_controle lc where lc.id=md5('demo:ligne')::uuid;
  insert into public.source_controle values(source,l,p);
  insert into coreflow_private.plan_contenu(version_id,snapshot)
    values(v,jsonb_build_object('schema','qnexus-plan-1','rows',jsonb_build_array(
      jsonb_build_object('source',source,'msaDomain','Axe production'))));
  update public.version_document set statut='verification' where id=v;
  insert into public.approbation(version_id,utilisateur_id,etape,decision,signature) values
    (v,md5('demo:verification-a')::uuid,'verification','accepte','{"fixture":true}'),
    (v,q,'approbation','accepte','{"fixture":true}');
  update public.version_document set statut='approuve' where id=v;
  update public.version_document set statut='publie' where id=v;
  insert into public.plan_publication(version_id,projet_id,date_effet,publie_par,qualification)
    values(v,p,instant,q,jsonb_build_object(source::text,preuve));

  perform pg_temp.require(coreflow_private.plan_domaine_msa_applicable(l,instant)='Axe production','frozen published domain');
  perform pg_temp.require(coreflow_private.plan_domaine_msa_applicable(md5('demo:ligne')::uuid,instant) is null,'legacy plan untouched');
  begin
    perform coreflow_private.plan_domaine_msa_applicable(l,instant-interval '1 second');
    raise exception 'future publication admitted';
  exception when check_violation then null; end;
  begin
    perform public.spc_activer(q,qs,l,reference,'[]','fixture','Wrong','comparability');
    raise exception 'domain mismatch admitted';
  exception when check_violation then null; end;
  valide:=public.spc_activer(q,qs,l,reference,'[]','fixture','Axe production','comparability');
  perform pg_temp.require((select domaine_msa='Axe production' and version_plan_id=v from public.configuration_spc where id=valide),'SPC activation tracks applicable plan version and domain');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',op,'session_id',os)::text,true);
  perform pg_temp.require(exists(
    select 1 from jsonb_array_elements(public.plan_surveillance_poste(p,md5('demo:poste')::uuid)) x
      where x->>'line'=l::text and x->>'qualification'='qualified'
  ),'read-only workstation uses the actual Plan adapter');
  perform set_config('request.jwt.claims','{}',true);
  for variante in 1..2 loop
    d:=gen_random_uuid();v:=gen_random_uuid();l:=gen_random_uuid();
    insert into public.document(id,projet_id,type,libelle) values(d,p,'plan','Fixture invalid domain');
    insert into public.version_document(id,document_id,projet_id,numero) values(v,d,p,1);
    insert into public.plan_surveillance(projet_id,document_id,type) values(p,d,'production');
    insert into public.ligne_controle(id,version_id,projet_id,site_id,revision_caracteristique_id,
      operation_id,poste_id,instrument_id,frequence,echantillon,methode,reaction)
      select l,v,p,lc.site_id,r,lc.operation_id,lc.poste_id,i,lc.frequence,lc.echantillon,lc.methode,lc.reaction
      from public.ligne_controle lc where lc.id=md5('demo:ligne')::uuid;
    insert into public.source_controle values(source,l,p);
    insert into coreflow_private.plan_contenu(version_id,snapshot) values(v,jsonb_build_object('schema','qnexus-plan-1',
      'rows',case when variante=1 then jsonb_build_array(jsonb_build_object('source',source))
        else jsonb_build_array(jsonb_build_object('source',source,'msaDomain','Axe production'),
          jsonb_build_object('source',source,'msaDomain','Other')) end));
    update public.version_document set statut='verification' where id=v;
    insert into public.approbation(version_id,utilisateur_id,etape,decision,signature) values
      (v,md5('demo:verification-a')::uuid,'verification','accepte','{"fixture":true}'),
      (v,q,'approbation','accepte','{"fixture":true}');
    update public.version_document set statut='approuve' where id=v;
    update public.version_document set statut='publie' where id=v;
    insert into public.plan_publication(version_id,projet_id,date_effet,publie_par,qualification) values(v,p,instant,q,'{}');
    begin
      perform public.spc_activer(q,qs,l,reference,'[]','fixture','Axe production','comparability');
      raise exception 'missing or ambiguous domain admitted';
    exception when check_violation then
      if sqlerrm<>'spc_plan_msa_domain_missing_or_ambiguous' then raise; end if;
    end;
  end loop;

  -- R03: re-calibrate without revising the publication; read before and at effect.
  origine_cal:=md5('demo:etalonnage')::uuid;
  publication_initiale:=(select version_plan_id from public.configuration_spc where id=valide);
  insert into public.etalonnage(id,instrument_id,date_effet,echeance,certificat,decision)
    values(nouveau_cal,i,instant+interval '1 hour',instant+interval '8 hours',
      'certificats/'||site||'/'||nouveau_cal||'/certificat.pdf','accepte');
  perform set_config('request.jwt.claims',jsonb_build_object('sub',q,'session_id',qs)::text,true);
  perform pg_temp.require(public.plan_surveillance_qualifier(p,i,r,'Micromètre','Axe production',instant+interval '59 minutes')
    ->>'calibrationId'=origine_cal::text,'R03 old calibration before new effect');
  perform pg_temp.require(public.plan_surveillance_qualifier(p,i,r,'Micromètre','Axe production',instant+interval '1 hour')
    ->>'calibrationId'=nouveau_cal::text,'R03 renewal exactly at new effect');
  perform pg_temp.require(public.plan_surveillance_qualifier(p,i,r,'Micromètre','Axe production',instant+interval '8 hours')
    ->>'state'='expired','R03 expiry exactly at boundary');
  perform pg_temp.require((select qualification->source::text->>'calibrationId'=origine_cal::text
    from public.plan_publication where version_id=publication_initiale),'R03 publication keeps exact previous calibration');
  perform set_config('request.jwt.claims','{}',true);

  msadoc:=gen_random_uuid();msaver:=gen_random_uuid();
  insert into public.document(id,projet_id,type,libelle) values(msadoc,p,'msa','Conditional fixture');
  insert into public.version_document(id,document_id,projet_id,numero) values(msaver,msadoc,p,1);
  insert into public.etude_msa(instrument_id,site_id,projet_id,revision_caracteristique_id,version_id,methode,
    decision,date_effet,echeance,methode_mesure,domaine_validite,restrictions)
    values(i,site,p,r,msaver,'anova','conditionnel',instant,instant+interval '1 day','Micromètre','Axe production','surveillance');
  update public.version_document set statut='verification' where id=msaver;
  insert into public.approbation(version_id,utilisateur_id,etape,decision,signature) values
    (msaver,md5('demo:verification-a')::uuid,'verification','accepte','{"fixture":true}'),
    (msaver,q,'approbation','accepte','{"fixture":true}');
  update public.version_document set statut='approuve' where id=msaver;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',q,'session_id',qs)::text,true);
  preuve:=public.plan_surveillance_qualifier(p,i,r,'Micromètre','Axe production',instant);
  perform pg_temp.require(preuve->>'state'='conditional','conditional proof remains non-qualified');
  delete from auth.sessions where id=os;
  perform set_config('request.jwt.claims',jsonb_build_object('sub',op,'session_id',os)::text,true);
  begin
    perform coreflow_private.msa_qualification_plan(i,p,r,'Micromètre','Axe production',instant);
    raise exception 'revoked session admitted';
  exception when insufficient_privilege then null; end;
end $$;
rollback;
