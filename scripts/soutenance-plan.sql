begin;
set local role authenticated;
do $$
begin
  perform set_config('request.jwt.claim.sub',md5('demo:qualite-a')::uuid::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('session_id',md5('m052:session:demo:qualite-a')::uuid)::text,true);
end $$;
select jsonb_build_object(
  'project',md5('demo:projet-a')::uuid,
  'plan',public.plan_surveillance_lire(md5('demo:projet-a')::uuid),
  'stationControls',(select jsonb_object_agg(p.id::text,public.plan_surveillance_poste(md5('demo:projet-a')::uuid,p.id))
    from public.poste p where p.site_id=md5('demo:site-a')::uuid and p.statut='actif')
);
rollback;
