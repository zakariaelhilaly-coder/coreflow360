-- AMD-04 : historique append-only et préparation transactionnelle des notifications.
create function coreflow_private.amdec_tracer_actions() returns trigger
language plpgsql security definer set search_path='' as $$
declare changement record; cle uuid; responsable uuid;
begin
  for changement in
    select a.valeur avant,n.valeur apres
    from jsonb_array_elements(coalesce(old.instantane->'amdec'->'actions','[]')) a(valeur)
    full join jsonb_array_elements(coalesce(new.instantane->'amdec'->'actions','[]')) n(valeur)
      on a.valeur->>'id'=n.valeur->>'id'
    where a.valeur is distinct from n.valeur
  loop
    cle := (coalesce(changement.apres,changement.avant)->>'id')::uuid;
    insert into public.audit_log(utilisateur_id,action,objet,avant,apres,motif)
      values(auth.uid(),'amdec.action',new.id::text||'/'||cle::text,changement.avant,changement.apres,
        case when changement.avant is null then 'creation' when changement.apres is null then 'retrait' else 'modification' end);
    if changement.avant->>'owner' is distinct from changement.apres->>'owner'
      or changement.avant->>'due' is distinct from changement.apres->>'due'
      or changement.avant->>'state' is distinct from changement.apres->>'state' then
      responsable := (changement.apres->>'owner')::uuid;
      insert into public.outbox_evenement(type,objet_id,cle_idempotence,payload)
      values('amdec.action.modifiee',cle,'amdec:'||new.id||':'||new.amdec_revision||':'||cle,
        jsonb_build_object('version_id',new.id,'projet_id',new.projet_id,'responsable_id',responsable,
          'echeance',changement.apres->>'due','etat',changement.apres->>'state'))
      on conflict (cle_idempotence) do nothing;
      if responsable is not null and changement.apres->>'state'<>'closed'
        and (changement.apres->>'due')::date>=current_date then
        insert into public.outbox_evenement(type,objet_id,cle_idempotence,payload,prochaine_tentative)
          values('amdec.action.echeance',cle,'amdec:echeance:'||new.id||':'||new.amdec_revision||':'||cle,
            jsonb_build_object('version_id',new.id,'projet_id',new.projet_id,'responsable_id',responsable,
              'echeance',changement.apres->>'due'),
            greatest(now(),((changement.apres->>'due')::date::timestamp at time zone 'UTC')-interval '1 day'))
          on conflict (cle_idempotence) do nothing;
      end if;
    end if;
  end loop;
  return new;
end $$;
create trigger amdec_tracer_actions after update of instantane on public.version_document
for each row when (old.amdec_revision is distinct from new.amdec_revision)
execute function coreflow_private.amdec_tracer_actions();

create function public.amdec_journal(p_version uuid,p_action uuid)
returns table(id bigint,date_evenement timestamptz,acteur text,motif text,avant jsonb,apres jsonb)
language plpgsql stable security definer set search_path='' as $$
begin
  if not coreflow_private.session_document_active() or not exists (
    select 1 from public.version_document v join public.etude_amdec e on e.document_id=v.document_id
      where v.id=p_version and coreflow_private.lit_projet(v.projet_id,'amdec')
  ) then raise exception 'Journal hors périmètre' using errcode='42501'; end if;
  return query select a.id,a.date_evenement,u.nom,a.motif,a.avant,a.apres
    from public.audit_log a left join public.utilisateur u on u.id=a.utilisateur_id
    where a.objet=p_version::text||'/'||p_action::text and a.action='amdec.action'
    order by a.id desc limit 200;
end $$;
revoke all on function coreflow_private.amdec_tracer_actions(),public.amdec_journal(uuid,uuid) from public,anon,authenticated;
grant execute on function public.amdec_journal(uuid,uuid) to authenticated;
create index audit_amdec_action_idx on public.audit_log(objet,id desc) where action='amdec.action';
