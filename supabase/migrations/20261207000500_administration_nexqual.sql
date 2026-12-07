-- Le catalogue des huit rôles reste celui du MLD V0.5.
-- Aucun client ne reçoit de privilège d'écriture sur les tables métier.

create function public.contexte_nexqual() returns jsonb
language sql stable security definer set search_path = '' as $$
  with affectations as (
    select a.* from public.affectation a
    where a.utilisateur_id = auth.uid()
      and coreflow_private.session_document_active()
      and coreflow_private.membre_actif(a.entreprise_id)
  ), contextes as (
    select a.entreprise_id,a.site_id,a.projet_id from affectations a
    where a.projet_id is not null or a.role_id <> 'auditeur'
    union
    select a.entreprise_id,a.site_id,p.id
    from affectations a join public.projet p on p.site_id=a.site_id
    where a.projet_id is null and a.role_id not in ('auditeur','consultant')
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'entreprise_id',c.entreprise_id,'entreprise',e.nom,
    'site_id',c.site_id,'site',s.nom,
    'projet_id',c.projet_id,'projet',p.client,
    'droits',coalesce((select jsonb_agg(d.module || ':' || d.action order by d.module,d.action)
      from public.permission d where coreflow_private.autorise(
        c.entreprise_id,c.site_id,c.projet_id,d.module,d.action)), '[]'::jsonb)
  ) order by e.nom,s.nom,p.client nulls first,c.site_id,c.projet_id), '[]'::jsonb)
  from contextes c join public.entreprise e on e.id=c.entreprise_id
  join public.site s on s.id=c.site_id left join public.projet p on p.id=c.projet_id;
$$;

create function coreflow_private.exiger_admin_site(p_site uuid, p_acteur uuid)
returns uuid language plpgsql stable set search_path = '' as $$
declare entreprise uuid;
begin
  select s.entreprise_id into entreprise from public.site s where s.id=p_site;
  if entreprise is null or p_acteur is null
     or not coreflow_private.autorise_acteur(p_acteur,entreprise,p_site,null,'comptes','G') then
    raise exception 'Administration hors périmètre' using errcode='42501';
  end if;
  return entreprise;
end $$;

create function coreflow_private.admin_session(p_site uuid, p_verrou boolean)
returns uuid language plpgsql set search_path = '' as $$
declare entreprise uuid;
begin
  if not coreflow_private.session_document_active() then
    raise exception 'Session active requise' using errcode='42501';
  end if;
  entreprise := coreflow_private.exiger_admin_site(p_site,auth.uid());
  if p_verrou then
    perform 1 from public.entreprise e where e.id=entreprise for update;
    if not coreflow_private.session_document_active() then
      raise exception 'Session active requise' using errcode='42501';
    end if;
    perform coreflow_private.exiger_admin_site(p_site,auth.uid());
  end if;
  return entreprise;
end $$;

create function public.admin_autoriser_invitation(p_site uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform coreflow_private.admin_session(p_site,false);
  return true;
end $$;

-- L'Edge Function passe l'identité vérifiée, jamais celle fournie dans le JSON du client.
create function public.admin_enregistrer_invitation(
  p_site uuid, p_email text, p_type text, p_acteur uuid, p_session uuid
) returns void language plpgsql security definer set search_path = '' as $$
declare entreprise uuid;
declare cible uuid;
begin
  entreprise := coreflow_private.exiger_admin_site(p_site,p_acteur);
  perform 1 from public.entreprise e where e.id=entreprise for update;
  if not exists (
    select 1 from auth.sessions s where s.id=p_session and s.user_id=p_acteur
      and (s.not_after is null or s.not_after>now())
  ) then raise exception 'Session active requise' using errcode='42501'; end if;
  perform coreflow_private.exiger_admin_site(p_site,p_acteur);

  select case when count(*)=1 then (array_agg(u.id))[1] end into cible
    from auth.users u where lower(u.email)=lower(btrim(p_email)) and u.deleted_at is null;
  if cible is null or cible=p_acteur then
    raise exception 'Invitation non disponible' using errcode='42501';
  end if;

  insert into public.utilisateur (id,nom,email)
    values(cible,split_part(btrim(p_email),'@',1),lower(btrim(p_email))) on conflict (id) do nothing;
  insert into public.membre_entreprise (utilisateur_id,entreprise_id,type_membre,statut,invite_par)
    values(cible,entreprise,p_type,'invite',p_acteur)
    on conflict (utilisateur_id,entreprise_id) do nothing;
  if found then
    insert into public.audit_log (utilisateur_id,action,objet,apres)
      values(p_acteur,'inviter','membre_entreprise',jsonb_build_object('utilisateur_id',cible,'entreprise_id',entreprise,'site_id',p_site));
  end if;
end $$;

create function coreflow_private.peut_modifier_membre(p_entreprise uuid, p_cible uuid)
returns boolean language sql stable set search_path = '' as $$
  select p_cible <> auth.uid()
    and not exists (
      select 1 from public.affectation a where a.entreprise_id=p_entreprise and a.utilisateur_id=p_cible
        and not coreflow_private.autorise(p_entreprise,a.site_id,null,'comptes','G')
    )
    and (
      exists (select 1 from public.affectation a where a.entreprise_id=p_entreprise and a.utilisateur_id=p_cible)
      or exists (select 1 from public.membre_entreprise m where m.entreprise_id=p_entreprise
        and m.utilisateur_id=p_cible and m.invite_par=auth.uid())
      or not exists (select 1 from public.site s where s.entreprise_id=p_entreprise
        and not coreflow_private.autorise(p_entreprise,s.id,null,'comptes','G'))
    );
$$;

create function public.admin_annuaire(p_site uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare entreprise uuid;
begin
  entreprise := coreflow_private.admin_session(p_site,false);
  return jsonb_build_object(
    'membres',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',u.id,'nom',u.nom,'email',u.email,'type',m.type_membre,'statut',m.statut,
        'profil_statut',u.statut,'modifiable',coreflow_private.peut_modifier_membre(entreprise,u.id),
        'affectations',coalesce((
          select jsonb_agg(jsonb_build_object('role',a.role_id,'projet_id',a.projet_id) order by a.role_id,a.projet_id)
          from public.affectation a where a.site_id=p_site and a.utilisateur_id=u.id
        ),'[]'::jsonb)
      ) order by u.nom,u.id)
      from public.membre_entreprise m join public.utilisateur u on u.id=m.utilisateur_id
      where m.entreprise_id=entreprise
    ),'[]'::jsonb),
    'projets',coalesce((
      select jsonb_agg(jsonb_build_object('id',p.id,'libelle',p.client) order by p.client,p.id)
      from public.projet p where p.site_id=p_site
    ),'[]'::jsonb)
  );
end $$;

create function public.admin_modifier_membre(p_site uuid, p_cible uuid, p_statut text)
returns void language plpgsql security definer set search_path = '' as $$
declare entreprise uuid;
begin
  entreprise := coreflow_private.admin_session(p_site,true);
  if p_statut is null or p_statut not in ('actif','suspendu')
     or not coreflow_private.peut_modifier_membre(entreprise,p_cible) then
    raise exception 'Modification hors périmètre' using errcode='42501';
  end if;
  if p_statut='actif' and not exists (
    select 1 from auth.users a join public.utilisateur u on u.id=a.id
    where a.id=p_cible and a.email_confirmed_at is not null and a.deleted_at is null and u.statut='actif'
      and (a.banned_until is null or a.banned_until<=now())
  ) then raise exception 'Le compte doit être confirmé et actif' using errcode='23514'; end if;

  update public.membre_entreprise m set statut=p_statut,
    date_activation=case when p_statut='actif' then coalesce(m.date_activation,now()) else m.date_activation end
  where m.entreprise_id=entreprise and m.utilisateur_id=p_cible;
  if not found then raise exception 'Membre hors entreprise' using errcode='42501'; end if;
end $$;

create function public.admin_modifier_affectation(
  p_site uuid, p_cible uuid, p_role text, p_projet uuid, p_ajouter boolean
) returns void language plpgsql security definer set search_path = '' as $$
declare entreprise uuid;
begin
  entreprise := coreflow_private.admin_session(p_site,true);
  if p_cible is null or p_cible=auth.uid() or p_ajouter is null
    or not exists (select 1 from public.role r where r.id=p_role)
    or not exists (select 1 from public.membre_entreprise m where m.entreprise_id=entreprise and m.utilisateur_id=p_cible)
    or (p_projet is not null and not exists (select 1 from public.projet p where p.site_id=p_site and p.id=p_projet))
    or (p_ajouter and p_role='auditeur' and p_projet is null)
    or (p_ajouter and exists (
      select 1 from public.membre_entreprise m where m.entreprise_id=entreprise
        and m.utilisateur_id=p_cible and (
          (m.type_membre='externe' and p_role<>'auditeur')
          or (m.type_membre='consultant' and p_role<>'consultant')
        )
    )) then
    raise exception 'Affectation hors périmètre' using errcode='42501';
  end if;
  if p_ajouter then
    insert into public.affectation (utilisateur_id,entreprise_id,site_id,projet_id,role_id)
    values (p_cible,entreprise,p_site,p_projet,p_role)
    on conflict (utilisateur_id,site_id,projet_id,role_id) do nothing;
  else
    delete from public.affectation a where a.utilisateur_id=p_cible and a.site_id=p_site
      and a.projet_id is not distinct from p_projet and a.role_id=p_role;
  end if;
end $$;

revoke all on function coreflow_private.exiger_admin_site(uuid,uuid),
  coreflow_private.admin_session(uuid,boolean),coreflow_private.peut_modifier_membre(uuid,uuid)
  from public,anon,authenticated,service_role;

revoke all on function public.contexte_nexqual(),public.admin_autoriser_invitation(uuid),
  public.admin_annuaire(uuid),public.admin_modifier_membre(uuid,uuid,text),
  public.admin_modifier_affectation(uuid,uuid,text,uuid,boolean),
  public.admin_enregistrer_invitation(uuid,text,text,uuid,uuid) from public,anon,authenticated,service_role;

grant execute on function public.contexte_nexqual(),public.admin_autoriser_invitation(uuid),
  public.admin_annuaire(uuid),public.admin_modifier_membre(uuid,uuid,text),
  public.admin_modifier_affectation(uuid,uuid,text,uuid,boolean) to authenticated;
grant execute on function public.admin_enregistrer_invitation(uuid,text,text,uuid,uuid) to service_role;
