create function public.msa_registre(p_site uuid,p_projet uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare results jsonb;
begin
  if not coreflow_private.session_document_active() or not exists(
    select 1 from public.site s where s.id=p_site
      and (p_projet is null or exists(select 1 from public.projet p where p.id=p_projet and p.site_id=s.id))
      and coreflow_private.autorise(s.entreprise_id,s.id,p_projet,'msa','R')
  ) then raise exception 'msa_access_denied' using errcode='42501'; end if;
  select coalesce(jsonb_agg(to_jsonb(i) - 'justification_non_applicabilite' || jsonb_build_object('etalonnage',(
    select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'date_effet',e.date_effet,'echeance',e.echeance,'decision',e.decision)
      order by e.date_effet desc,e.id),'[]'::jsonb)
    from public.etalonnage e where e.instrument_id=i.id
  )) order by i.code),'[]'::jsonb) into results
  from (select * from public.instrument where site_id=p_site order by code limit 200) i;
  return results;
end $$;

create function public.msa_statut_instrument(p_instrument uuid,p_statut text,p_motif text)
returns void language plpgsql security definer set search_path='' as $$
declare i public.instrument;
begin
  select inst.* into i from public.instrument inst join public.site s on s.id=inst.site_id
    where inst.id=p_instrument and coreflow_private.session_document_active()
      and coreflow_private.autorise(s.entreprise_id,s.id,null,'msa','U') for update of inst;
  if not found then raise exception 'msa_access_denied' using errcode='42501'; end if;
  if p_statut is null or p_statut not in ('disponible','maintenance','hors_service','inconnu')
    or coalesce(length(btrim(p_motif)),0) not between 1 and 400 then
    raise exception 'msa_invalid_status' using errcode='22023';
  end if;
  update public.instrument set statut_operationnel=p_statut where id=i.id;
  insert into public.audit_log(utilisateur_id,action,objet,avant,apres,motif)
    values(auth.uid(),'msa.instrument.statut',i.id::text,
      jsonb_build_object('status',i.statut_operationnel),jsonb_build_object('status',p_statut),p_motif);
end $$;

revoke all on function public.msa_registre(uuid,uuid),public.msa_statut_instrument(uuid,text,text)
  from public,anon,authenticated;
grant execute on function public.msa_registre(uuid,uuid),public.msa_statut_instrument(uuid,text,text) to authenticated;
