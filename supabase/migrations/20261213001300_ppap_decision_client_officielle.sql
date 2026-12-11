begin;

create table coreflow_private.ppap_mandat_client (
  partage_id uuid primary key references coreflow_private.ppap_partage_client,
  accorde_par uuid not null references public.utilisateur,
  accorde_le timestamptz not null default now()
);
alter table coreflow_private.ppap_mandat_client enable row level security;
revoke all on coreflow_private.ppap_mandat_client from public,anon,authenticated,service_role;

create function public.ppap_mandat_client_modifier(p_partage uuid,p_actif boolean,p_motif text) returns void
language plpgsql security definer set search_path='' as $$
declare
  partage coreflow_private.ppap_partage_client;
  projet public.projet;
begin
  select * into partage from coreflow_private.ppap_partage_client where id=p_partage for update;
  select * into projet from public.projet where id=partage.projet_id;
  if projet.id is null or not coreflow_private.session_document_active() or not coalesce(
    coreflow_private.autorise_acteur(auth.uid(),projet.entreprise_id,projet.site_id,null,'comptes','G'),false
  ) then raise exception 'ppap_mandate_admin' using errcode='42501'; end if;
  if p_actif is null or coalesce(p_motif,'') !~ '[^[:space:]]' or length(p_motif)>1000 then
    raise exception 'ppap_mandate_reason' using errcode='23514';
  end if;
  if p_actif then
    if partage.revoque_le is not null or partage.expiration<=now() or partage.destinataire_id=auth.uid()
      or not exists (select 1 from coreflow_private.ppap_partage_destinataires(projet) r where r.id=partage.destinataire_id)
      or not exists (select 1 from coreflow_private.ppap_psw_pdf where version_id=partage.version_id and verifie_le is not null)
    then raise exception 'ppap_client_mandate_invalid' using errcode='23514'; end if;
    insert into coreflow_private.ppap_mandat_client(partage_id,accorde_par) values (p_partage,auth.uid())
      on conflict do nothing;
  else
    delete from coreflow_private.ppap_mandat_client where partage_id=p_partage;
  end if;
  if found then
    insert into public.audit_log(utilisateur_id,action,objet,motif,apres)
      values(auth.uid(),'ppap.mandat_client_modifie',p_partage::text,btrim(p_motif),
        jsonb_build_object('actif',p_actif,'projet',partage.projet_id,'version',partage.version_id,'acteur',partage.destinataire_id));
  end if;
end $$;

create function coreflow_private.ppap_partage_client_autorise(p_partage uuid)
returns coreflow_private.ppap_partage_client language plpgsql set search_path='' as $$
declare
  partage coreflow_private.ppap_partage_client;
begin
  select s.* into partage from coreflow_private.ppap_partage_client s
    join coreflow_private.ppap_mandat_client m on m.partage_id=s.id
    join coreflow_private.ppap_psw_pdf pdf on pdf.version_id=s.version_id and pdf.verifie_le is not null
    join public.projet p on p.id=s.projet_id
    join public.membre_entreprise a on a.entreprise_id=p.entreprise_id and a.utilisateur_id=s.destinataire_id
    where s.id=p_partage and s.destinataire_id=auth.uid() and s.expiration>now() and s.revoque_le is null
      and a.type_membre='externe' and a.statut='actif' and coreflow_private.session_document_active()
      and coreflow_private.autorise_acteur(auth.uid(),p.entreprise_id,p.site_id,p.id,'ppap','R')
    for share of s,m;
  if not found then raise exception 'ppap_client_mandate_required' using errcode='42501'; end if;
  return partage;
end $$;

alter table coreflow_private.ppap_decision_client
  add column conditions text,
  add column actions text,
  add column echeance timestamptz,
  add column quantite integer,
  add constraint ppap_client_interim_limites check (
    (echeance is null or isfinite(echeance)) and (quantite is null or quantite>0) and
    case when decision='interim_approval' then
      coalesce(conditions,'') ~ '[^[:space:]]' and coalesce(actions,'') ~ '[^[:space:]]'
      and (echeance is not null or quantite is not null)
    else conditions is null and actions is null and echeance is null and quantite is null end
  );
create unique index ppap_client_une_decision_interim on coreflow_private.ppap_decision_client(partage_id)
  where decision='interim_approval';
create unique index ppap_client_une_decision_finale on coreflow_private.ppap_decision_client(partage_id)
  where decision in ('approved','rejected');

create function coreflow_private.ppap_decision_client_guard() returns trigger
language plpgsql set search_path='' as $$
declare partage coreflow_private.ppap_partage_client;
begin
  if tg_op<>'INSERT' then raise exception 'ppap_client_decision_immutable' using errcode='23514'; end if;
  partage := coreflow_private.ppap_partage_client_autorise(new.partage_id);
  if (new.version_id,new.projet_id,new.acteur_id) is distinct from (partage.version_id,partage.projet_id,auth.uid()) then
    raise exception 'ppap_client_mandate_required' using errcode='42501';
  end if;
  return new;
end $$;
drop trigger ppap_fermer_decision_client on coreflow_private.ppap_decision_client;
create trigger ppap_decision_client_guard before insert or update or delete on coreflow_private.ppap_decision_client
  for each row execute function coreflow_private.ppap_decision_client_guard();

create function public.ppap_client_decider(p_partage uuid,p_decision text,p_motif text,p_conditions text,
  p_actions text,p_echeance timestamptz,p_quantite integer) returns uuid
language plpgsql security definer set search_path='' as $$
declare
  partage coreflow_private.ppap_partage_client;
  identifiant uuid;
begin
  perform 1 from coreflow_private.ppap_partage_client where id=p_partage and destinataire_id=auth.uid() for update;
  partage := coreflow_private.ppap_partage_client_autorise(p_partage);
  if greatest(length(p_motif),length(p_conditions),length(p_actions))>2000 or p_echeance<=now()
    or exists (select 1 from coreflow_private.ppap_decision_client where partage_id=p_partage and decision in ('approved','rejected'))
  then raise exception 'ppap_client_decision_invalid' using errcode='23514'; end if;
  insert into coreflow_private.ppap_decision_client(partage_id,version_id,projet_id,acteur_id,decision,motif,conditions,actions,echeance,quantite)
    values(p_partage,partage.version_id,partage.projet_id,auth.uid(),p_decision,p_motif,p_conditions,p_actions,p_echeance,p_quantite)
    returning id into identifiant;
  insert into public.audit_log(utilisateur_id,action,objet,motif,apres)
    values(auth.uid(),'ppap.client_decision',identifiant::text,p_motif,
      jsonb_build_object('partage',p_partage,'version',partage.version_id,'decision',p_decision,
        'conditions',p_conditions,'actions',p_actions,'echeance',p_echeance,'quantite',p_quantite));
  return identifiant;
end $$;

create function public.ppap_client_dossier(p_partage uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare partage coreflow_private.ppap_partage_client;
begin
  partage := coreflow_private.ppap_partage_client_autorise(p_partage);
  return (select jsonb_build_object('version',partage.version_id,'preuves',partage.manifeste,
    'pdf',encode(pdf.contenu,'base64'),'sha256',pdf.sha256,'expiration',partage.expiration,
    'decisions',coalesce((select jsonb_agg(to_jsonb(d) order by d.date_decision,d.id)
      from coreflow_private.ppap_decision_client d where d.partage_id=p_partage),'[]'::jsonb))
    from coreflow_private.ppap_psw_pdf pdf where pdf.version_id=partage.version_id);
end $$;

revoke all on function coreflow_private.ppap_partage_client_autorise(uuid),coreflow_private.ppap_decision_client_guard(),
  public.ppap_mandat_client_modifier(uuid,boolean,text),public.ppap_client_dossier(uuid),
  public.ppap_client_decider(uuid,text,text,text,text,timestamptz,integer) from public,anon,authenticated,service_role;
grant execute on function public.ppap_mandat_client_modifier(uuid,boolean,text),public.ppap_client_dossier(uuid),
  public.ppap_client_decider(uuid,text,text,text,text,timestamptz,integer) to authenticated;
create function public.ppap_mandats_catalogue(p_site uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare site public.site;
begin
  select * into site from public.site where id=p_site;
  if site.id is null or not coreflow_private.session_document_active() or not coalesce(
    coreflow_private.autorise_acteur(auth.uid(),site.entreprise_id,site.id,null,'comptes','G'),false
  ) then raise exception 'ppap_mandate_admin' using errcode='42501'; end if;

  return coalesce((select jsonb_agg(jsonb_build_object(
    'id',d.id,'label',doc.libelle,'client',p.client,'chef_actuel',h.chef_id,
    'chefs',coalesce((select jsonb_agg(jsonb_build_object('id',u.id,'label',u.nom) order by u.nom,u.id)
      from public.affectation a join public.utilisateur u on u.id=a.utilisateur_id
      where a.projet_id=p.id and a.role_id='chef' and u.id<>auth.uid()
      and coreflow_private.autorise_acteur(u.id,p.entreprise_id,p.site_id,p.id,'ppap','R')),'[]'::jsonb),
    'processus',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'label',x.libelle) order by x.libelle,x.id)
      from public.processus x where x.projet_id=p.id),'[]'::jsonb),
    'profils',coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'label',x.contrat||' v'||x.version) order by x.version desc,x.id)
      from coreflow_private.ppap_profil_client x where x.projet_id=p.id),'[]'::jsonb),
    'partages',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'label',u.nom||' v'||v.numero,
       'actif',m.partage_id is not null) order by s.cree_le desc,s.id)
      from coreflow_private.ppap_partage_client s join public.version_document v on v.id=s.version_id
      join public.utilisateur u on u.id=s.destinataire_id
      join coreflow_private.ppap_psw_pdf pdf on pdf.version_id=v.id and pdf.verifie_le is not null
      left join coreflow_private.ppap_mandat_client m on m.partage_id=s.id
      where v.document_id=d.document_id and s.expiration>now() and s.revoque_le is null),'[]'::jsonb)
  ) order by doc.libelle,d.id)
  from public.dossier_ppap d join public.projet p on p.id=d.projet_id
  join public.document doc on doc.id=d.document_id
  left join coreflow_private.ppap_habilitation_responsable h on h.dossier_id=d.id
  where p.site_id=site.id),'[]'::jsonb);
end $$;

revoke all on function public.ppap_mandats_catalogue(uuid) from public,anon,authenticated,service_role;
grant execute on function public.ppap_mandats_catalogue(uuid) to authenticated;
create or replace function public.ppap_partages_lire(p_version uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  projet public.projet := coreflow_private.ppap_partage_projet(p_version,'R');
  peut_modifier boolean := coreflow_private.autorise(projet.entreprise_id,projet.site_id,projet.id,'ppap','U');
  preparable boolean := coreflow_private.ppap_partage_preparable(p_version);
begin
  return jsonb_build_object('preparable',preparable,'peut_modifier',peut_modifier,
    'blocages',to_jsonb(array_remove(array[
      case when not exists(select 1 from coreflow_private.ppap_psw_pdf pdf
        where pdf.version_id=p_version and pdf.verifie_le is not null) then 'signature_publication' end,
      case when not exists(select 1 from coreflow_private.ppap_partage_client s
        join coreflow_private.ppap_mandat_client m on m.partage_id=s.id
        where s.version_id=p_version and s.revoque_le is null and s.expiration>now()) then 'mandat_client' end
    ]::text[],null)),
    'destinataires',case when peut_modifier and preparable then coalesce((
      select jsonb_agg(to_jsonb(r) order by r.nom,r.id) from coreflow_private.ppap_partage_destinataires(projet) r
    ),'[]'::jsonb) else '[]'::jsonb end,
    'candidats',case when peut_modifier and preparable then coalesce((
      select jsonb_agg(to_jsonb(c) order by c.categorie,c.version) from coreflow_private.ppap_partage_candidats(p_version) c
    ),'[]'::jsonb) else '[]'::jsonb end,
    'partages',coalesce((
      select jsonb_agg(jsonb_build_object('id',s.id,'version',s.version_id,'destinataire',u.nom,
        'destinataire_actif',exists (select 1 from coreflow_private.ppap_partage_destinataires(projet) r where r.id=s.destinataire_id),
        'expiration',s.expiration,'cree_le',s.cree_le,'revoque_le',s.revoque_le,'motif',s.motif_revocation,
        'etat',case when s.revoque_le is not null then 'revoque' when s.expiration <= now() then 'expire' else 'preparation' end,
        'manifeste',coalesce((
          select jsonb_agg(case when coreflow_private.lit_version((x->>'version')::uuid)
            then x||'{"visible":true}'::jsonb else jsonb_build_object('categorie',x->'categorie','visible',false) end order by ord)
          from jsonb_array_elements(s.manifeste) with ordinality t(x,ord)
        ),'[]'::jsonb)) order by s.cree_le desc,s.id)
      from coreflow_private.ppap_partage_client s join public.utilisateur u on u.id=s.destinataire_id
      where s.version_id=p_version
    ),'[]'::jsonb),
    'decisions',coalesce((
      select jsonb_agg(jsonb_build_object('id',d.id,'partage',d.partage_id,'version',d.version_id,
        'acteur',u.nom,'date',d.date_decision,'decision',d.decision,'motif',d.motif,
        'conditions',d.conditions,'actions',d.actions,'echeance',d.echeance,'quantite',d.quantite,
        'preuve',case when coreflow_private.lit_version(d.preuve_id) then d.preuve_id end) order by d.date_decision,d.id)
      from coreflow_private.ppap_decision_client d join public.utilisateur u on u.id=d.acteur_id where d.version_id=p_version
    ),'[]'::jsonb));
end $$;

commit;
